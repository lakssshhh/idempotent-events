const EVENT_ID = 'test-event-' + Date.now();

async function fire(attempt: number) {
  const res = await fetch('http://localhost:3000/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eventId: EVENT_ID,
      type: 'order.created',
      payload: { orderId: 42, amount: 19.99 },
    }),
  });
  const data = await res.json();
  console.log(`publish #${attempt}:`, data);
}

async function main() {
  console.log(`Firing event ${EVENT_ID} 3 times...`);
  for (let i = 1; i <= 3; i++) {
    await fire(i);
  }
  console.log('\nCheck the worker terminal — expect 1 "Processed" and 2 "Duplicate" logs.');
}

main();