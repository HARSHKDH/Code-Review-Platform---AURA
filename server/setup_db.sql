-- Create user if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_user WHERE usename = 'aura_user') THEN
    CREATE USER aura_user WITH PASSWORD 'aura_password';
  END IF;
END
$$;

-- Create database if not exists
SELECT 'CREATE DATABASE aura OWNER aura_user'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'aura')\gexec

-- Grant privileges
GRANT ALL PRIVILEGES ON DATABASE aura TO aura_user;
