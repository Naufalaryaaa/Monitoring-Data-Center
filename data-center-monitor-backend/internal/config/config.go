package config

import (
	"log"
	"os"

	"github.com/joho/godotenv"
)

type Config struct {
	DBDSN          string
	Port           string
	JWTSecret      string
	CORSOrigin     string
	GmailUser      string
	GmailPass      string
	AlertRecipient string
}

func Load() Config {
	if err := godotenv.Load(); err != nil {
		log.Println("Info: .env not found, using environment variables and defaults")
	}

	jwtSecret := getEnv("JWT_SECRET", "")
	if jwtSecret == "" {
		jwtSecret = "dev-pindad-monitoring-secret-change-in-production"
		log.Println("Warning: JWT_SECRET not set, using development fallback secret")
	}

	return Config{
		DBDSN:          getEnv("DB_DSN", "root:@tcp(localhost:3306)/monitoring_db"),
		Port:           getEnv("PORT", "8080"),
		JWTSecret:      jwtSecret,
		CORSOrigin:     getEnv("CORS_ORIGIN", "http://localhost:3000"),
		GmailUser:      getEnv("GMAIL_USER", ""),
		GmailPass:      getEnv("GMAIL_PASS", ""),
		AlertRecipient: getEnv("ALERT_RECIPIENT", ""),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
