export const config = {
  port: Number(process.env.PORT ?? 3000),
  adminEmail: process.env.ADMIN_EMAIL ?? 'admin@shop.example',
  adminPassword: process.env.ADMIN_PASSWORD ?? 'admin12345',
  webhookSecret: process.env.WEBHOOK_SECRET ?? 'dev-webhook-secret',
  tokenTtlSeconds: 24 * 60 * 60,
  rateLimitPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE ?? 300),
  currency: 'AMD',
};
