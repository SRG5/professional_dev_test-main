// ./cdc-consumer/index.js
const { Kafka, logLevel } = require('kafkajs');

const brokers = (process.env.KAFKA_BROKERS || 'kafka:9092').split(',');
const topic   = process.env.KAFKA_TOPIC_CDC || 'tidb_cdc_appdb';
const groupId = process.env.KAFKA_GROUP_ID  || 'cdc-consumer-group';

const kafka = new Kafka({ clientId: 'cdc-consumer', brokers, logLevel: logLevel.INFO });
const consumer = kafka.consumer({ groupId });

(async () => {
  try {
    console.log(JSON.stringify({ action: 'cdc.consumer.start', brokers, topic, groupId, ts: new Date().toISOString() }));
    await consumer.connect();
    await consumer.subscribe({ topic, fromBeginning: true });
    console.log(JSON.stringify({ action: 'cdc.consumer.connected', brokers, topic, groupId }));

    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        const keyStr = message.key ? message.key.toString() : null;
        const valStr = message.value ? message.value.toString() : null;
        let parsed = null;
        try { parsed = JSON.parse(valStr); } catch (_) {}
        console.log(JSON.stringify({
          action: 'cdc.message',
          topic, partition,
          offset: message.offset,
          key: keyStr,
          value: parsed || valStr,
          headers: message.headers || null,
        }));
      },
    });
  } catch (err) {
    console.error(JSON.stringify({ action: 'cdc.consumer.error', error: err.message, stack: err.stack }));
    process.exit(1);
  }
})();