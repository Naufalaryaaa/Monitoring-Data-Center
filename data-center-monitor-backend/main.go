package main

import (
	"database/sql"
	"log"
	"net/http"

	"data-center-monitor-backend/internal/config"
	"data-center-monitor-backend/internal/handlers"

	_ "github.com/go-sql-driver/mysql"
	"github.com/robfig/cron/v3"
)

func main() {
	cfg := config.Load()

	db, err := sql.Open("mysql", cfg.DBDSN)
	if err != nil {
		log.Fatalf("DB open error: %v", err)
	}
	defer db.Close()

	if err := db.Ping(); err != nil {
		log.Fatalf("DB ping error: %v", err)
	}

	h := handlers.New(db, cfg, "./sql_files")
	if err := h.EnsureSchemaAndDemoUser(); err != nil {
		log.Fatalf("Schema initialization error: %v", err)
	}

	c := cron.New()
	if _, err := c.AddFunc("0 8 * * *", func() {
		log.Println("Running daily 08:00 database size-drop digest check")
		if err := h.CheckAndNotify(); err != nil {
			log.Printf("Daily notify skipped/error: %v", err)
		}
	}); err != nil {
		log.Fatalf("Cron setup error: %v", err)
	}
	c.Start()
	defer c.Stop()

	addr := ":" + cfg.Port
	log.Printf("PT Pindad Data Center Monitoring API running on http://localhost%s", addr)
	log.Fatal(http.ListenAndServe(addr, h.Routes()))
}
