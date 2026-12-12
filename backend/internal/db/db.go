package db

import (
	"context"
	"os"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Querier is the subset of database behaviour the handlers depend on.
// Both *pgxpool.Pool and pgx.Tx satisfy it, which lets tests run a handler
// inside a transaction that is rolled back afterwards.
// Calling Begin on a pgx.Tx creates a savepoint.
type Querier interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
	Begin(ctx context.Context) (pgx.Tx, error)
}

// Initializes a connection pool to the PostgreSQL database.
func InitDB() *pgxpool.Pool {
	// Get database URL from environment, panic if doesnt exist.
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		panic("DATABASE_URL is required")
	}

	// Create a new connection pool to the database.
	pool, err := pgxpool.New(context.Background(), dbURL)
	if err != nil {
		panic(err)
	}

	return pool
}
