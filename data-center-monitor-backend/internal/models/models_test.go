package models

import (
	"encoding/json"
	"testing"
	"time"
)

func TestDetectSizeDrops_ConsecutiveSnapshots(t *testing.T) {
	records := []DBSizeRecord{
		{ID: 1, Date: "2025-05-01", Filename: "erp.sql", Application: "erp.pindad.co.id", SizeKB: 500, Environment: "Production"},
		{ID: 2, Date: "2025-05-02", Filename: "erp.sql", Application: "erp.pindad.co.id", SizeKB: 500, Environment: "Production"},
		{ID: 3, Date: "2025-05-03", Filename: "erp.sql", Application: "erp.pindad.co.id", SizeKB: 350, Environment: "Production"},
		{ID: 4, Date: "2025-05-01", Filename: "hris.sql", Application: "hris.pindad.co.id", SizeKB: 200, Environment: "Staging"},
		{ID: 5, Date: "2025-05-04", Filename: "hris.sql", Application: "hris.pindad.co.id", SizeKB: 100, Environment: "Staging"},
	}

	alerts := DetectSizeDrops(records)
	if len(alerts) != 2 {
		t.Fatalf("expected 2 alerts, got %d", len(alerts))
	}
	if alerts[0].Filename != "hris.sql" || alerts[0].Prev != 200 || alerts[0].Cur != 100 || alerts[0].DropKB != 100 || alerts[0].DropPercent != 50.0 {
		t.Fatalf("unexpected first alert: %+v", alerts[0])
	}
	if alerts[1].Filename != "erp.sql" || alerts[1].Prev != 500 || alerts[1].Cur != 350 || alerts[1].DropKB != 150 || alerts[1].DropPercent != 30.0 {
		t.Fatalf("unexpected second alert: %+v", alerts[1])
	}
}

func TestDetectSizeDrops_EmptyReturnsNonNilJSONArray(t *testing.T) {
	alerts := DetectSizeDrops(nil)
	raw, err := json.Marshal(alerts)
	if err != nil {
		t.Fatalf("marshal error: %v", err)
	}
	if string(raw) != "[]" {
		t.Fatalf("expected JSON [], got %s", string(raw))
	}
}

func TestFilterRecentAlerts_TodayAndYesterdayOnly(t *testing.T) {
	now := time.Date(2026, 12, 11, 8, 0, 0, 0, time.UTC)
	alerts := []AlertItem{
		{ID: 1, Date: "2026-12-11", Filename: "today.sql"},
		{ID: 2, Date: "2026-12-10", Filename: "yesterday.sql"},
		{ID: 3, Date: "2026-12-09", Filename: "old.sql"},
	}
	recent := FilterRecentAlerts(alerts, now)
	if len(recent) != 2 {
		t.Fatalf("expected 2 recent alerts, got %d", len(recent))
	}
}

func TestValidators(t *testing.T) {
	if !IsValidStatus("Aktif") || !IsValidStatus("Inactive") || IsValidStatus("Deleted") {
		t.Fatal("IsValidStatus check failed")
	}
	if !IsValidEnvironment("Production") || !IsValidEnvironment("Staging") || !IsValidEnvironment("Obsolete") || IsValidEnvironment("Local") {
		t.Fatal("IsValidEnvironment check failed")
	}
}
