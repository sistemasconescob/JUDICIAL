export const env = {
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",

  imap: {
    host: process.env.IMAP_HOST ?? "",
    port: Number(process.env.IMAP_PORT ?? 993),
    user: process.env.IMAP_USER ?? "",
    password: process.env.IMAP_PASSWORD ?? "",
    mailbox: process.env.IMAP_MAILBOX ?? "INBOX",
    pollIntervalMs: Number(process.env.IMAP_POLL_INTERVAL_MS ?? 60000),
  },

  smtp: {
    host: process.env.SMTP_HOST ?? "",
    port: Number(process.env.SMTP_PORT ?? 465),
    user: process.env.SMTP_USER ?? "",
    oauthClientId: process.env.SMTP_OAUTH_CLIENT_ID ?? "",
    oauthClientSecret: process.env.SMTP_OAUTH_CLIENT_SECRET ?? "",
    oauthRefreshToken: process.env.SMTP_OAUTH_REFRESH_TOKEN ?? "",
  },

  sendgrid: {
    apiKey: process.env.SENDGRID_API_KEY ?? "",
    fromEmail: process.env.SENDGRID_FROM_EMAIL ?? "alertas@tudominio.com",
    alertToEmail: process.env.ALERT_EMAIL_TO ?? "",
  },

  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID ?? "",
    authToken: process.env.TWILIO_AUTH_TOKEN ?? "",
    whatsappFrom: process.env.TWILIO_WHATSAPP_FROM ?? "",
    alertWhatsappTo: process.env.ALERT_WHATSAPP_TO ?? "",
  },

  webPush: {
    publicKey: process.env.VAPID_PUBLIC_KEY ?? "",
    privateKey: process.env.VAPID_PRIVATE_KEY ?? "",
    subject: process.env.VAPID_SUBJECT ?? "mailto:sistemas@conescob.international",
  },

  siigo: {
    baseUrl: process.env.SIIGO_API_BASE_URL ?? "https://api.siigo.com",
    username: process.env.SIIGO_USERNAME ?? "",
    accessKey: process.env.SIIGO_ACCESS_KEY ?? "",
    partnerId: process.env.SIIGO_PARTNER_ID ?? "",
  },

  scraping: {
    consultaUnificadaUrl:
      process.env.CONSULTA_UNIFICADA_URL ?? "https://consultaprocesos.ramajudicial.gov.co/Procesos/NumeroRadicacion",
    dailyCron: process.env.SCRAPING_DAILY_CRON ?? "0 6 * * *",
    concurrency: Number(process.env.SCRAPING_CONCURRENCY ?? 2),
    siglo21: { user: process.env.SIGLO_XXI_USER ?? "", password: process.env.SIGLO_XXI_PASSWORD ?? "" },
    superSociedades: { user: process.env.SUPERSOCIEDADES_USER ?? "", password: process.env.SUPERSOCIEDADES_PASSWORD ?? "" },
    sic: { user: process.env.SIC_USER ?? "", password: process.env.SIC_PASSWORD ?? "" },
  },

  inactividadDias: Number(process.env.INACTIVIDAD_DIAS ?? 30),

  // Reporte diario resumen (ICARUS: "reporte de las 7 a.m.").
  digest: {
    cron: process.env.RESUMEN_DIARIO_CRON ?? "0 7 * * *",
  },
};

export function tieneCredencialesIMAP(): boolean {
  return Boolean(env.imap.host && env.imap.user && env.imap.password);
}

export function tieneCredencialesSendgrid(): boolean {
  return Boolean(env.sendgrid.apiKey);
}

export function tieneCredencialesTwilio(): boolean {
  return Boolean(env.twilio.accountSid && env.twilio.authToken);
}

export function tieneCredencialesSMTP(): boolean {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.oauthRefreshToken);
}
