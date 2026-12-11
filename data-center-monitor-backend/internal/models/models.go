package models

import (
	"math"
	"sort"
	"time"
)

type DBSizeRecord struct {
	ID          int    `json:"id"`
	Date        string `json:"date"`
	Filename    string `json:"filename"`
	Application string `json:"application"`
	SizeKB      int64  `json:"size_kb"`
	Status      string `json:"status"`
	Environment string `json:"environment"`
	Notes       string `json:"notes"`
}

type AlertItem struct {
	ID          int     `json:"id"`
	Filename    string  `json:"filename"`
	Application string  `json:"application"`
	Environment string  `json:"environment"`
	Date        string  `json:"date"`
	Prev        int64   `json:"prev"`
	Cur         int64   `json:"cur"`
	DropKB      int64   `json:"drop_kb"`
	DropPercent float64 `json:"drop_percent"`
}

type User struct {
	ID       int    `json:"id"`
	Username string `json:"username"`
}

type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type RegisterRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type UpdateDBSizeRequest struct {
	Application string `json:"application"`
	Status      string `json:"status"`
	Environment string `json:"environment"`
	Notes       string `json:"notes"`
}

type AuthResponse struct {
	Message string `json:"message,omitempty"`
	Token   string `json:"token"`
	User    User   `json:"user"`
}

type UploadResponse struct {
	Message        string       `json:"message"`
	Record         DBSizeRecord `json:"record"`
	AlertTriggered bool         `json:"alert_triggered"`
	PreviousSizeKB *int64       `json:"previous_size_kb,omitempty"`
}

func IsValidStatus(status string) bool {
	return status == "Aktif" || status == "Inactive"
}

func IsValidEnvironment(env string) bool {
	return env == "Production" || env == "Staging" || env == "Obsolete"
}

// DetectSizeDrops scans all records grouped by filename in chronological order
// and reports every snapshot whose size decreased relative to its immediately preceding snapshot.
// Always returns a non-nil slice so JSON marshals to [] rather than null.
func DetectSizeDrops(records []DBSizeRecord) []AlertItem {
	alerts := make([]AlertItem, 0)
	if len(records) == 0 {
		return alerts
	}

	sorted := make([]DBSizeRecord, len(records))
	copy(sorted, records)
	sort.Slice(sorted, func(i, j int) bool {
		if sorted[i].Filename != sorted[j].Filename {
			return sorted[i].Filename < sorted[j].Filename
		}
		if sorted[i].Date != sorted[j].Date {
			return sorted[i].Date < sorted[j].Date
		}
		return sorted[i].ID < sorted[j].ID
	})

	lastByFile := make(map[string]DBSizeRecord)
	for _, rec := range sorted {
		if prev, ok := lastByFile[rec.Filename]; ok && rec.SizeKB < prev.SizeKB {
			dropKB := prev.SizeKB - rec.SizeKB
			var dropPct float64
			if prev.SizeKB > 0 {
				dropPct = math.Round((float64(dropKB)/float64(prev.SizeKB))*1000) / 10
			}
			alerts = append(alerts, AlertItem{
				ID:          rec.ID,
				Filename:    rec.Filename,
				Application: rec.Application,
				Environment: rec.Environment,
				Date:        rec.Date,
				Prev:        prev.SizeKB,
				Cur:         rec.SizeKB,
				DropKB:      dropKB,
				DropPercent: dropPct,
			})
		}
		lastByFile[rec.Filename] = rec
	}

	sort.Slice(alerts, func(i, j int) bool {
		if alerts[i].Date != alerts[j].Date {
			return alerts[i].Date > alerts[j].Date
		}
		return alerts[i].ID > alerts[j].ID
	})

	return alerts
}

// FilterRecentAlerts returns only alerts whose Date is today or yesterday relative to now.
func FilterRecentAlerts(alerts []AlertItem, now time.Time) []AlertItem {
	today := now.Format("2006-01-02")
	yesterday := now.AddDate(0, 0, -1).Format("2006-01-02")
	recent := make([]AlertItem, 0)
	for _, a := range alerts {
		if a.Date == today || a.Date == yesterday {
			recent = append(recent, a)
		}
	}
	return recent
}
