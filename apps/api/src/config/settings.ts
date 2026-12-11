/**
 * Every environment variable the API reads, and what it means. This is the
 * reference for developers and operators; settings.spec.ts fails if code
 * reads a variable missing here, or one here is no longer read.
 * Hospital installers set these in deploy/.env (see docs/DEPLOY-ONPREM.md).
 */
export const SETTINGS = {
  // Core (validated at startup by packages/config and security.ts)
  NODE_ENV: 'development | test | production.',
  API_PORT: 'Port to listen on (default 3001).',
  CLIENT_URL: 'Web app origin, for CORS. Must be a full URL.',
  ALLOWED_ORIGINS: 'Extra CORS origins, comma-separated.',
  DATABASE_URL: 'PostgreSQL with TimescaleDB.',
  SHADOW_DATABASE_URL:
    'Empty TimescaleDB database for the migration drift check.',
  JWT_SECRET:
    'At least 32 characters; the API refuses to start otherwise, or with the .env.example placeholder in production.',
  JWT_ISSUER: 'Optional issuer claim on tokens.',
  JWT_AUDIENCE: 'Optional audience claim on tokens.',
  JWT_ACCESS_TOKEN_TTL: 'Access token lifetime in seconds (default 900).',
  JWT_REFRESH_TOKEN_TTL: 'Refresh token lifetime in seconds (default 7 days).',
  PASSWORD_SALT_ROUNDS: 'bcrypt cost, at least 10 (default 12).',
  CSRF_COOKIE_NAME: 'CSRF cookie name (default "biotrakr.csrf").',
  CSRF_HEADER_NAME: 'CSRF header name (default "x-biotrakr-csrf-token").',
  TRUST_PROXY:
    'Behind a reverse proxy: how many hops to trust (e.g. "1"), so rate limits see the real client.',
  API_DOCS_ENABLED:
    '"true" serves Swagger at /api/docs in production (always on otherwise).',
  APP_URL: 'Public address of the web app, used for links in messages.',

  // Outside notices for urgent reports (email, SMS, webhook)
  SMTP_HOST:
    'Mail server. Email is on when this and NOTIFY_EMAIL_FROM are set.',
  SMTP_PORT: 'Mail server port (default 587).',
  SMTP_SECURE: '"true" for implicit TLS (port 465).',
  SMTP_USER: 'Mail server login.',
  SMTP_PASSWORD: 'Mail server password.',
  NOTIFY_EMAIL_FROM: 'Sender, e.g. "BioTrakr <biotrakr@hospital.example>".',
  NOTIFY_SMS_URL:
    'SMS provider address; {to}, {to_digits} and {text} are filled in, URL-encoded.',
  NOTIFY_SMS_METHOD: 'GET (default) or POST.',
  NOTIFY_SMS_BODY:
    'POST body template: JSON if it starts with "{", else a form.',
  NOTIFY_SMS_HEADERS: 'Extra headers, as a JSON object.',
  NOTIFY_SMS_TEXT:
    'Message wording (default "BioTrakr: {title} {link}"); match the DLT template.',
  NOTIFY_SMS_SUCCESS_MATCH:
    "Text the provider's reply must contain for the SMS to count as sent.",
  NOTIFY_WEBHOOK_URL:
    "Where to POST signed urgent notices for the hospital's own gateway.",
  NOTIFY_WEBHOOK_SECRET:
    'HMAC key for the webhook, at least 16 characters; nothing is sent unsigned.',
  NOTIFY_ESCALATE_MINUTES:
    'Escalation steps until work starts (default "15,60").',
  NOTIFY_ESCALATE_REPEAT_MINUTES:
    'Then again every N minutes for a day (default 60, at least 5; 0 = never).',
  NOTIFY_JOBS: '"off" stops escalation and delivery in this instance.',
  NOTIFY_JOB_INTERVAL_MS:
    'How often escalation and delivery run (default 30 s).',

  // Schedules and limits
  PM_LEAD_DAYS:
    'Open PM work orders this many days before they fall due (0-90, default 14).',
  PM_JOBS: '"off" stops the hourly PM pass in this instance.',
  PM_JOB_INTERVAL_MS: 'How often the PM pass runs (default an hour).',
  DOWNTIME_LIMIT_CRITICAL_HOURS:
    'Repair limit for critical and life-saving equipment (default 72, BMMP).',
  DOWNTIME_LIMIT_OTHER_HOURS: 'Repair limit for everything else (default 168).',
  UPTIME_TARGET_PERCENT:
    'Uptime target (default 95; NHSRC sets 90 for CHCs, 80 for PHCs).',

  // System health
  SYSTEM_CHECKS:
    '"off" turns the five-minute installation checks off in this instance.',
  SYSTEM_CHECK_INTERVAL_MS: 'How often the checks run (default five minutes).',
  BACKUP_STATUS_FILE:
    'Status file the backup container writes (set by deploy/docker-compose.yml).',
  HEARTBEAT_URL:
    'Called after each healthy check, for an outside monitor that alerts when calls stop.',
} as const satisfies Record<string, string>;

export type SettingName = keyof typeof SETTINGS;
