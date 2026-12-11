package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/smtp"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"data-center-monitor-backend/internal/auth"
	"data-center-monitor-backend/internal/config"
	"data-center-monitor-backend/internal/models"

	"github.com/rs/cors"
)

const (
	tokenTTL       = 24 * time.Hour
	MaxUploadBytes = 100 << 20 // 100 MB
)

type Handler struct {
	db             *sql.DB
	cfg            config.Config
	uploadDir      string
	maxUploadBytes int64
}

func New(db *sql.DB, cfg config.Config, uploadDir string) *Handler {
	if uploadDir == "" {
		uploadDir = "./sql_files"
	}
	return &Handler{
		db:             db,
		cfg:            cfg,
		uploadDir:      uploadDir,
		maxUploadBytes: MaxUploadBytes,
	}
}

func (h *Handler) SetMaxUploadBytes(limit int64) {
	if limit > 0 {
		h.maxUploadBytes = limit
	}
}

func SanitizeSQLFilename(raw string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", errors.New("nama file tidak boleh kosong")
	}
	if strings.ContainsAny(trimmed, "\r\n") {
		return "", errors.New("nama file mengandung karakter tidak valid")
	}
	normalized := strings.ReplaceAll(trimmed, "\\", "/")
	base := filepath.Base(normalized)
	if base == "" || base == "." || base == "/" || len(base) <= len(".sql") {
		return "", errors.New("nama file tidak valid")
	}
	if utf8.RuneCountInString(base) > 255 {
		return "", errors.New("nama file maksimal 255 karakter")
	}
	if !strings.EqualFold(filepath.Ext(base), ".sql") {
		return "", errors.New("hanya file dengan ekstensi .sql yang diperbolehkan")
	}
	return base, nil
}

func validateMetadata(application, status, environment, notes string) error {
	if application == "" {
		return errors.New("nama aplikasi wajib diisi")
	}
	if utf8.RuneCountInString(application) > 50 {
		return errors.New("nama aplikasi maksimal 50 karakter")
	}
	if !models.IsValidStatus(status) {
		return errors.New("status harus Aktif atau Inactive")
	}
	if !models.IsValidEnvironment(environment) {
		return errors.New("environment harus Production, Staging, atau Obsolete")
	}
	if utf8.RuneCountInString(notes) > 255 {
		return errors.New("catatan maksimal 255 karakter")
	}
	return nil
}

func (h *Handler) EnsureSchemaAndDemoUser() error {
	_, err := h.db.Exec(`
		CREATE TABLE IF NOT EXISTS db_sizes (
			id INT AUTO_INCREMENT PRIMARY KEY,
			date DATE NOT NULL,
			filename VARCHAR(255) NOT NULL,
			application VARCHAR(50) NOT NULL,
			size_kb BIGINT NOT NULL,
			status VARCHAR(50) DEFAULT NULL,
			environment VARCHAR(32) DEFAULT NULL,
			notes VARCHAR(255) NOT NULL
		);
	`)
	if err != nil {
		return fmt.Errorf("create db_sizes table: %w", err)
	}

	_, err = h.db.Exec(`
		CREATE TABLE IF NOT EXISTS users (
			id INT AUTO_INCREMENT PRIMARY KEY,
			username VARCHAR(255) NOT NULL,
			password VARCHAR(255) NOT NULL
		);
	`)
	if err != nil {
		return fmt.Errorf("create users table: %w", err)
	}

	var exists bool
	if err := h.db.QueryRow("SELECT EXISTS(SELECT 1 FROM users WHERE username = ?)", "demo").Scan(&exists); err != nil {
		return fmt.Errorf("check demo user: %w", err)
	}
	if !exists {
		hashed, err := auth.HashPassword("demo123")
		if err != nil {
			return fmt.Errorf("hash demo password: %w", err)
		}
		if _, err := h.db.Exec("INSERT INTO users (username, password) VALUES (?, ?)", "demo", hashed); err != nil {
			return fmt.Errorf("seed demo user: %w", err)
		}
		log.Println("Seeded demo user: demo / demo123")
	}
	return nil
}

func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	protect := func(fn http.HandlerFunc) http.Handler {
		return auth.Middleware(h.cfg.JWTSecret, fn)
	}

	mux.HandleFunc("/health", h.Health)
	mux.HandleFunc("/login", h.Login)
	mux.HandleFunc("/register", h.Register)

	mux.Handle("/me", protect(h.Me))
	mux.Handle("/db-sizes", protect(h.GetDBSizes))
	mux.Handle("/db-sizes/", protect(h.DBSizeByID))
	mux.Handle("/upload", protect(h.UploadSQLFile))
	mux.Handle("/alerts", protect(h.GetAlerts))

	return cors.New(cors.Options{
		AllowedOrigins:   []string{h.cfg.CORSOrigin},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Content-Type", "Authorization"},
		AllowCredentials: true,
	}).Handler(mux)
}

func (h *Handler) Health(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "Method tidak diizinkan")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, "Method tidak diizinkan")
		return
	}

	var req models.RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "Format request tidak valid")
		return
	}
	req.Username = strings.TrimSpace(req.Username)
	if len(req.Username) < 3 {
		writeError(w, http.StatusBadRequest, "Username minimal 3 karakter")
		return
	}
	if len(req.Password) < 6 {
		writeError(w, http.StatusBadRequest, "Password minimal 6 karakter")
		return
	}

	var exists bool
	if err := h.db.QueryRow("SELECT EXISTS(SELECT 1 FROM users WHERE username = ?)", req.Username).Scan(&exists); err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal memeriksa data pengguna")
		return
	}
	if exists {
		writeError(w, http.StatusConflict, "Username sudah terdaftar")
		return
	}

	hashed, err := auth.HashPassword(req.Password)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal memproses password")
		return
	}

	res, err := h.db.Exec("INSERT INTO users (username, password) VALUES (?, ?)", req.Username, hashed)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal mendaftarkan akun")
		return
	}
	lastID, _ := res.LastInsertId()
	userID := int(lastID)

	tok, err := auth.GenerateToken(h.cfg.JWTSecret, userID, req.Username, tokenTTL)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal membuat token sesi")
		return
	}

	writeJSON(w, http.StatusCreated, models.AuthResponse{
		Message: "Akun berhasil terdaftar",
		Token:   tok,
		User:    models.User{ID: userID, Username: req.Username},
	})
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, "Method tidak diizinkan")
		return
	}

	var req models.LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "Format request tidak valid")
		return
	}
	req.Username = strings.TrimSpace(req.Username)
	if req.Username == "" || req.Password == "" {
		writeError(w, http.StatusBadRequest, "Username dan password wajib diisi")
		return
	}

	var userID int
	var storedPassword string
	err := h.db.QueryRow("SELECT id, password FROM users WHERE username = ?", req.Username).Scan(&userID, &storedPassword)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, http.StatusUnauthorized, "Username atau password salah")
			return
		}
		writeError(w, http.StatusInternalServerError, "Gagal memeriksa kredensial")
		return
	}

	valid, needsUpgrade := auth.VerifyPassword(storedPassword, req.Password)
	if !valid {
		writeError(w, http.StatusUnauthorized, "Username atau password salah")
		return
	}

	if needsUpgrade {
		if upgraded, hashErr := auth.HashPassword(req.Password); hashErr == nil {
			if _, updErr := h.db.Exec("UPDATE users SET password = ? WHERE id = ?", upgraded, userID); updErr != nil {
				log.Printf("Warning: failed to upgrade legacy password hash for user %d: %v", userID, updErr)
			}
		}
	}

	tok, err := auth.GenerateToken(h.cfg.JWTSecret, userID, req.Username, tokenTTL)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal membuat token sesi")
		return
	}

	writeJSON(w, http.StatusOK, models.AuthResponse{
		Message: "Login berhasil",
		Token:   tok,
		User:    models.User{ID: userID, Username: req.Username},
	})
}

func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "Method tidak diizinkan")
		return
	}
	claims, ok := auth.UserFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak valid")
		return
	}
	writeJSON(w, http.StatusOK, models.User{
		ID:       claims.UserID,
		Username: claims.Username,
	})
}

func (h *Handler) queryAllDBSizes() ([]models.DBSizeRecord, error) {
	rows, err := h.db.Query(`
		SELECT id, date, filename, IFNULL(application, ''), size_kb, IFNULL(status, ''), IFNULL(environment, ''), IFNULL(notes, '')
		FROM db_sizes
		ORDER BY date DESC, id DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]models.DBSizeRecord, 0)
	for rows.Next() {
		var rec models.DBSizeRecord
		if err := rows.Scan(&rec.ID, &rec.Date, &rec.Filename, &rec.Application, &rec.SizeKB, &rec.Status, &rec.Environment, &rec.Notes); err != nil {
			return nil, err
		}
		out = append(out, rec)
	}
	return out, rows.Err()
}

func (h *Handler) GetDBSizes(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "Method tidak diizinkan")
		return
	}
	records, err := h.queryAllDBSizes()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal memuat data database")
		return
	}
	writeJSON(w, http.StatusOK, records)
}

func (h *Handler) DBSizeByID(w http.ResponseWriter, r *http.Request) {
	idStr := strings.TrimPrefix(r.URL.Path, "/db-sizes/")
	id, err := strconv.Atoi(idStr)
	if err != nil || id <= 0 {
		writeError(w, http.StatusBadRequest, "ID data tidak valid")
		return
	}

	switch r.Method {
	case http.MethodPut:
		h.updateDBSize(w, r, id)
	case http.MethodDelete:
		h.deleteDBSize(w, id)
	default:
		writeError(w, http.StatusMethodNotAllowed, "Method tidak diizinkan")
	}
}

func (h *Handler) updateDBSize(w http.ResponseWriter, r *http.Request, id int) {
	var req models.UpdateDBSizeRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "Format request tidak valid")
		return
	}
	req.Application = strings.TrimSpace(req.Application)
	req.Notes = strings.TrimSpace(req.Notes)

	if err := validateMetadata(req.Application, req.Status, req.Environment, req.Notes); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	var rec models.DBSizeRecord
	err := h.db.QueryRow(
		"SELECT id, date, filename, size_kb FROM db_sizes WHERE id = ?",
		id,
	).Scan(&rec.ID, &rec.Date, &rec.Filename, &rec.SizeKB)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, http.StatusNotFound, "Data database tidak ditemukan")
			return
		}
		writeError(w, http.StatusInternalServerError, "Gagal mencari data database")
		return
	}

	_, err = h.db.Exec(
		"UPDATE db_sizes SET application = ?, status = ?, environment = ?, notes = ? WHERE id = ?",
		req.Application, req.Status, req.Environment, req.Notes, id,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal memperbarui data database")
		return
	}

	rec.Application = req.Application
	rec.Status = req.Status
	rec.Environment = req.Environment
	rec.Notes = req.Notes

	writeJSON(w, http.StatusOK, rec)
}

func (h *Handler) deleteDBSize(w http.ResponseWriter, id int) {
	res, err := h.db.Exec("DELETE FROM db_sizes WHERE id = ?", id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal menghapus data database")
		return
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		writeError(w, http.StatusNotFound, "Data database tidak ditemukan")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Data berhasil dihapus"})
}

func (h *Handler) UploadSQLFile(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, "Method tidak diizinkan")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, h.maxUploadBytes)

	file, header, err := r.FormFile("sqlfile")
	if err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			writeError(w, http.StatusRequestEntityTooLarge, "Ukuran file melebihi batas maksimal yang diizinkan")
			return
		}
		writeError(w, http.StatusBadRequest, "File .sql wajib dipilih")
		return
	}
	defer file.Close()

	safeName, err := SanitizeSQLFilename(header.Filename)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	application := strings.TrimSpace(r.FormValue("application"))
	status := strings.TrimSpace(r.FormValue("status"))
	environment := strings.TrimSpace(r.FormValue("environment"))
	notes := strings.TrimSpace(r.FormValue("notes"))

	if err := validateMetadata(application, status, environment, notes); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	if err := os.MkdirAll(h.uploadDir, 0755); err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal menyiapkan folder penyimpanan")
		return
	}

	tmpFile, err := os.CreateTemp(h.uploadDir, "upload-*.tmp")
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal menyiapkan file sementara")
		return
	}
	tmpPath := tmpFile.Name()
	cleanupTmp := true
	defer func() {
		if cleanupTmp {
			_ = os.Remove(tmpPath)
		}
	}()

	writtenBytes, copyErr := io.Copy(tmpFile, file)
	closeErr := tmpFile.Close()
	if copyErr != nil || closeErr != nil {
		var maxErr *http.MaxBytesError
		if errors.As(copyErr, &maxErr) {
			writeError(w, http.StatusRequestEntityTooLarge, "Ukuran file melebihi batas maksimal yang diizinkan")
			return
		}
		writeError(w, http.StatusInternalServerError, "Gagal menulis isi file")
		return
	}

	sizeKB := writtenBytes / 1024
	if writtenBytes > 0 && sizeKB == 0 {
		sizeKB = 1
	}
	today := time.Now().Format("2006-01-02")

	res, err := h.db.Exec(
		"INSERT INTO db_sizes (date, filename, application, size_kb, status, environment, notes) VALUES (?, ?, ?, ?, ?, ?, ?)",
		today, safeName, application, sizeKB, status, environment, notes,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal mencatat data ke database")
		return
	}

	dstPath := filepath.Join(h.uploadDir, safeName)
	if err := os.Rename(tmpPath, dstPath); err != nil {
		log.Printf("Warning: failed to finalize uploaded file %s: %v", dstPath, err)
	} else {
		cleanupTmp = false
	}
	lastID, _ := res.LastInsertId()

	rec := models.DBSizeRecord{
		ID:          int(lastID),
		Date:        today,
		Filename:    safeName,
		Application: application,
		SizeKB:      sizeKB,
		Status:      status,
		Environment: environment,
		Notes:       notes,
	}

	var prevKB int64
	var prevPtr *int64
	alertTriggered := false
	err = h.db.QueryRow(`
		SELECT size_kb
		FROM db_sizes
		WHERE filename = ? AND id <> ?
		ORDER BY date DESC, id DESC
		LIMIT 1
	`, safeName, rec.ID).Scan(&prevKB)
	if err == nil {
		prevPtr = &prevKB
		if sizeKB < prevKB {
			alertTriggered = true
			body := fmt.Sprintf("Subject: [ALERT] Penurunan Size Database %s\n\nDatabase %s (%s - %s) mengalami penurunan ukuran pada %s: %d KB -> %d KB.\n",
				safeName, safeName, application, environment, today, prevKB, sizeKB,
			)
			go func() {
				if sendErr := h.sendGmail(body); sendErr != nil {
					log.Printf("Info: email alert skipped/failed: %v", sendErr)
				} else {
					log.Println("Email alert sent for", safeName)
				}
			}()
		}
	}

	writeJSON(w, http.StatusCreated, models.UploadResponse{
		Message:        "File berhasil diunggah dan dicatat ke database",
		Record:         rec,
		AlertTriggered: alertTriggered,
		PreviousSizeKB: prevPtr,
	})
}

func (h *Handler) GetAlerts(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "Method tidak diizinkan")
		return
	}
	records, err := h.queryAllDBSizes()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal memuat data alert")
		return
	}
	alerts := models.DetectSizeDrops(records)
	writeJSON(w, http.StatusOK, alerts)
}

// CheckAndNotify emails a daily digest for consecutive size drops from today or yesterday only.
func (h *Handler) CheckAndNotify() error {
	records, err := h.queryAllDBSizes()
	if err != nil {
		return err
	}
	recent := models.FilterRecentAlerts(models.DetectSizeDrops(records), time.Now())
	if len(recent) == 0 {
		return nil
	}

	var b strings.Builder
	b.WriteString("Subject: [ALERT] Ringkasan Penurunan Size Database PT Pindad\n\n")
	b.WriteString("Terdeteksi penurunan ukuran database terbaru:\n")
	for _, a := range recent {
		fmt.Fprintf(&b, "- %s (%s) pada %s: %d KB -> %d KB (-%.1f%%)\n", a.Filename, a.Environment, a.Date, a.Prev, a.Cur, a.DropPercent)
	}
	return h.sendGmail(b.String())
}

func (h *Handler) sendGmail(body string) error {
	if h.cfg.GmailUser == "" || h.cfg.GmailPass == "" || h.cfg.AlertRecipient == "" {
		return errors.New("SMTP env vars not configured (GMAIL_USER, GMAIL_PASS, ALERT_RECIPIENT)")
	}
	authSMTP := smtp.PlainAuth("", h.cfg.GmailUser, h.cfg.GmailPass, "smtp.gmail.com")
	return smtp.SendMail("smtp.gmail.com:587", authSMTP, h.cfg.GmailUser, []string{h.cfg.AlertRecipient}, []byte(body))
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}
