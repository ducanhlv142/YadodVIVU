// Biến môi trường cho test — luôn dùng cổng mock và database test riêng
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/yadodvivu_test";
process.env.AUTH_SECRET = "test-secret-test-secret-test-secret-123";
process.env.APP_URL = "http://localhost:3000";
process.env.PAYMENT_MODE = "mock";
process.env.PAYMENT_PROVIDERS = "mock";
process.env.BOOKING_HOLD_MINUTES = "15";
process.env.SEPAY_PAYMENT_PREFIX = "YDV";
