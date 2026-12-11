package handlers

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"data-center-monitor-backend/internal/auth"
	"data-center-monitor-backend/internal/config"
)

func testHandler() *Handler {
	cfg := config.Config{
		JWTSecret:  "handler-test-secret",
		CORSOrigin: "http://localhost:3000",
	}
	return New(nil, cfg, "./sql_files")
}

func makeAuthHeader(t *testing.T, secret string) string {
	t.Helper()
	tok, err := auth.GenerateToken(secret, 1, "demo", time.Hour)
	if err != nil {
		t.Fatalf("GenerateToken error: %v", err)
	}
	return "Bearer " + tok
}

func TestSanitizeSQLFilename(t *testing.T) {
	got, err := SanitizeSQLFilename("../../etc/passwd.sql")
	if err != nil || got != "passwd.sql" {
		t.Fatalf("expected passwd.sql, got %q (err=%v)", got, err)
	}
	got, err = SanitizeSQLFilename("backup_prod.SQL")
	if err != nil || got != "backup_prod.SQL" {
		t.Fatalf("expected backup_prod.SQL, got %q (err=%v)", got, err)
	}
	if _, err := SanitizeSQLFilename("notes.txt"); err == nil {
		t.Fatal("expected error for non-.sql file")
	}
	if _, err := SanitizeSQLFilename("   "); err == nil {
		t.Fatal("expected error for empty filename")
	}
	if _, err := SanitizeSQLFilename(".sql"); err == nil {
		t.Fatal("expected error for bare .sql filename")
	}
	if _, err := SanitizeSQLFilename("evil\r\n.sql"); err == nil {
		t.Fatal("expected error for filename containing CRLF")
	}
}

func TestHealthEndpoint(t *testing.T) {
	h := testHandler()
	rec := httptest.NewRecorder()
	h.Routes().ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var body map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil || body["status"] != "ok" {
		t.Fatalf("unexpected health response: %s", rec.Body.String())
	}
}

func TestProtectedRoutesRequireAuth(t *testing.T) {
	h := testHandler()
	router := h.Routes()
	cases := []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/me"},
		{http.MethodGet, "/db-sizes"},
		{http.MethodGet, "/alerts"},
		{http.MethodPut, "/db-sizes/1"},
		{http.MethodDelete, "/db-sizes/1"},
		{http.MethodPost, "/upload"},
	}
	for _, tc := range cases {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(tc.method, tc.path, nil))
		if rec.Code != http.StatusUnauthorized {
			t.Errorf("%s %s: expected 401 without token, got %d", tc.method, tc.path, rec.Code)
		}
	}
}

func TestRegisterValidation(t *testing.T) {
	h := testHandler()
	router := h.Routes()

	payload := bytes.NewBufferString(`{"username":"ab","password":"123"}`)
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/register", payload)
	req.Header.Set("Content-Type", "application/json")
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for short credentials, got %d (%s)", rec.Code, rec.Body.String())
	}
}

func TestUpdateDBSizeValidation(t *testing.T) {
	h := testHandler()
	router := h.Routes()
	hdr := makeAuthHeader(t, "handler-test-secret")

	payload := bytes.NewBufferString(`{"application":"erp.pindad.co.id","status":"Deleted","environment":"Local","notes":""}`)
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPut, "/db-sizes/1", payload)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", hdr)
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid status/environment, got %d (%s)", rec.Code, rec.Body.String())
	}
}

func TestUploadRejectsNonSQLFile(t *testing.T) {
	h := testHandler()
	router := h.Routes()
	hdr := makeAuthHeader(t, "handler-test-secret")

	var buf bytes.Buffer
	writer := multipart.NewWriter(&buf)
	part, err := writer.CreateFormFile("sqlfile", "readme.txt")
	if err != nil {
		t.Fatalf("CreateFormFile error: %v", err)
	}
	_, _ = part.Write([]byte("not sql"))
	_ = writer.WriteField("application", "erp.pindad.co.id")
	_ = writer.WriteField("status", "Aktif")
	_ = writer.WriteField("environment", "Production")
	_ = writer.Close()

	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/upload", &buf)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	req.Header.Set("Authorization", hdr)
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for non-.sql upload, got %d (%s)", rec.Code, rec.Body.String())
	}
}

func TestUpdateDBSizeValidation_RejectsEmptyOrOversizedFields(t *testing.T) {
	h := testHandler()
	router := h.Routes()
	hdr := makeAuthHeader(t, "handler-test-secret")

	cases := []string{
		`{"application":"","status":"Aktif","environment":"Production","notes":""}`,
		`{"application":"this-application-domain-name-is-definitely-longer-than-fifty-characters","status":"Aktif","environment":"Production","notes":""}`,
	}
	for _, body := range cases {
		rec := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodPut, "/db-sizes/1", bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", hdr)
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for payload %s, got %d (%s)", body, rec.Code, rec.Body.String())
		}
	}
}

func TestUploadRejectsOversizedBodyAndMetadata(t *testing.T) {
	h := testHandler()
	h.SetMaxUploadBytes(64)
	router := h.Routes()
	hdr := makeAuthHeader(t, "handler-test-secret")

	var buf bytes.Buffer
	writer := multipart.NewWriter(&buf)
	part, _ := writer.CreateFormFile("sqlfile", "big.sql")
	_, _ = part.Write(bytes.Repeat([]byte("A"), 200))
	_ = writer.WriteField("application", "erp.pindad.co.id")
	_ = writer.WriteField("status", "Aktif")
	_ = writer.WriteField("environment", "Production")
	_ = writer.Close()

	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/upload", &buf)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	req.Header.Set("Authorization", hdr)
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("expected 413 for oversized upload body, got %d (%s)", rec.Code, rec.Body.String())
	}
}
