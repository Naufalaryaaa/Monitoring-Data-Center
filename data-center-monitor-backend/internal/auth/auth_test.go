package auth

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestPasswordHashAndVerify(t *testing.T) {
	hash, err := HashPassword("secret123")
	if err != nil {
		t.Fatalf("HashPassword error: %v", err)
	}
	if !IsBcryptHash(hash) {
		t.Fatalf("expected bcrypt hash prefix, got %q", hash)
	}
	valid, needsUpgrade := VerifyPassword(hash, "secret123")
	if !valid || needsUpgrade {
		t.Fatalf("expected (true, false), got (%v, %v)", valid, needsUpgrade)
	}
	valid, needsUpgrade = VerifyPassword(hash, "wrong")
	if valid || needsUpgrade {
		t.Fatalf("expected (false, false), got (%v, %v)", valid, needsUpgrade)
	}
}

func TestVerifyPassword_LegacyPlaintext(t *testing.T) {
	valid, needsUpgrade := VerifyPassword("pindad", "pindad")
	if !valid || !needsUpgrade {
		t.Fatalf("expected (true, true) for matching legacy password, got (%v, %v)", valid, needsUpgrade)
	}
	valid, needsUpgrade = VerifyPassword("pindad", "wrong")
	if valid || needsUpgrade {
		t.Fatalf("expected (false, false) for wrong legacy password, got (%v, %v)", valid, needsUpgrade)
	}
}

func TestJWTGenerateAndParse(t *testing.T) {
	secret := "unit-test-secret"
	tok, err := GenerateToken(secret, 42, "demo", time.Hour)
	if err != nil {
		t.Fatalf("GenerateToken error: %v", err)
	}
	claims, err := ParseToken(secret, tok)
	if err != nil {
		t.Fatalf("ParseToken error: %v", err)
	}
	if claims.UserID != 42 || claims.Username != "demo" {
		t.Fatalf("unexpected claims: %+v", claims)
	}

	expiredTok, err := GenerateToken(secret, 42, "demo", -time.Minute)
	if err != nil {
		t.Fatalf("GenerateToken expired error: %v", err)
	}
	if _, err := ParseToken(secret, expiredTok); err == nil {
		t.Fatal("expected error for expired token")
	}
	if _, err := ParseToken("wrong-secret", tok); err == nil {
		t.Fatal("expected error for wrong secret")
	}
}

func TestMiddleware_AuthEnforcement(t *testing.T) {
	secret := "mw-test-secret"
	protected := Middleware(secret, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		claims, ok := UserFromContext(r.Context())
		if !ok || claims.Username != "demo" || claims.UserID != 7 {
			http.Error(w, "missing claims", http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusOK)
	}))

	// Missing Authorization header
	rec := httptest.NewRecorder()
	protected.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/me", nil))
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for missing header, got %d", rec.Code)
	}

	// Malformed token
	rec = httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/me", nil)
	req.Header.Set("Authorization", "Bearer invalid.token.here")
	protected.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for invalid token, got %d", rec.Code)
	}

	// Valid token
	tok, err := GenerateToken(secret, 7, "demo", time.Hour)
	if err != nil {
		t.Fatalf("GenerateToken error: %v", err)
	}
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/me", nil)
	req.Header.Set("Authorization", "Bearer "+tok)
	protected.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for valid token, got %d", rec.Code)
	}
}
