/**
 * Lightweight Kafka wrapper using kafkajs.
 * - If KAFKA_BROKERS is not set/reachable, methods degrade gracefully (log + no-op).
 * - Producer is created lazily on first send to minimize startup coupling.
 * - Topic auto-creation is enabled on the broker side (compose env).
 */

const { Kafka, logLevel } = require('kafkajs');

const BROKERS = (process.env.KAFKA_BROKERS || '').split(',').map(s => s.trim()).filter(Boolean);
const TOPIC_USERS = process.env.KAFKA_TOPIC_USERS || 'users';

// Internal state
let kafka = null;
let producer = null;
let ready = false;

function enabled() {
  return BROKERS.length > 0;
}

/** Initialize producer lazily, catch/connect errors to avoid crashing the API. */
async function ensureProducer() {
  if (!enabled()) return false;
  if (ready && producer) return true;
  try {
    if (!kafka) {
      kafka = new Kafka({
        clientId: 'api-service',
        brokers: BROKERS,
        retry: { retries: 5 },
        logLevel: logLevel.NOTHING
      });
    }
    producer = kafka.producer();
    await producer.connect();
    ready = true;
    console.log(`[Kafka] Producer connected to ${BROKERS.join(', ')}`);
    return true;
  } catch (err) {
    console.warn(`[Kafka] Failed to connect producer: ${err.message}`);
    ready = false;
    return false;
  }
}

/** Send a user event; type can be 'user.created' etc. */
async function sendUserEvent(type, payload) {
  try {
    if (!(await ensureProducer())) return;
    await producer.send({
      topic: TOPIC_USERS,
      messages: [
        {
          key: String(payload.id || ''),
          value: JSON.stringify({ type, ts: new Date().toISOString(), payload })
        }
      ]
    });
  } catch (err) {
    // Log and continue (do not fail the API request)
    console.warn(`[Kafka] sendUserEvent error: ${err.message}`);
  }
}

module.exports = { sendUserEvent };