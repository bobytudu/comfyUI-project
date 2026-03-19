const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

const port = 8000;

const clientId = uuidv4();
const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?clientId=${clientId}`);

ws.on('open', () => {
  console.log('WebSocket connected');
});

ws.on('error', (error) => {
  console.error('WebSocket error:', error);
});

ws.on('execution_start', () => {
  console.log('Execution started');
})
ws.on('execution_success', () => {
  console.log('Execution success');
})

ws.on('message', (data) => {
  const message = JSON.parse(data);
  console.log(message.type)
  if (message.type === 'status') {
      console.log(message);
    // console.log(`Progress: ${message.data.progress}%`);
  }
if (message.type === 'progress') {
    const value = message.data.value;
    const max = message.data.max;
    // try {
    //     const progress = (value / max) * 100;
    //     // console.log({ progress });
    // } catch (error) {
    //     console.log({ error: "failed to calculate progress" });
    // }
    // console.log(`Progress: (${value}/${max})%`);
}
if (message.type === 'execution_success') {
    console.log(`Execution success`);
}
// if (message.type === 'executed') {
//     console.log(message.data.status);
// }
});

// const axios = require('axios');

// const prompt = require('./workflow.json');

// axios.post(`http://127.0.0.1:${port}/prompt`, {
//   prompt,
//   client_id: clientId
// }).then(res => {
//   console.log('Prompt queued:', res.data.prompt_id);
// });