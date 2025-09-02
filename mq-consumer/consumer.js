/**
 * Minimal Kafka consumer that logs 'users' topic messages as JSON lines.
 * This is only for demonstration/verification of the message flow.
 */

const { Kafka, logLevel } = require('kafkajs');

const BROKERS = (process.env.KAFKA_BROKERS || 'kafka:9092').split(',').map(s => s.trim());
const TOPIC = process.env.KAFKA_TOPIC_USERS || 'users';

async function main() {
  const kafka = new Kafka({
    clientId: 'demo-consumer',
    brokers: BROKERS,
    logLevel: logLevel.NOTHING
  });

  const consumer = kafka.consumer({ groupId: 'demo-consumer-group' });
  await consumer.connect();
  console.log(`[Consumer] Connected to ${BROKERS.join(', ')}, subscribing to topic "${TOPIC}"`);
  await consumer.subscribe({ topic: TOPIC, fromBeginning: true });

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      const key = message.key?.toString() || '';
      const val = message.value?.toString() || '';
      console.log(JSON.stringify({ topic, partition, key, value: val }));
    }
  });
}

main().catch(err => {
  console.error(`[Consumer] Fatal: ${err.stack || err.message}`);
  process.exit(1);
});
