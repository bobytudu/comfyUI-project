const express = require('express');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const http = require('http');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const PORT = 8080;
const COMFYUI_URL = 'http://127.0.0.1:8000';
const COMFYUI_WS_URL = 'ws://127.0.0.1:8000';

app.use(express.json());

// Serve generated outputs (videos/images) from ComfyUI output folder
const outputsPath = path.join(__dirname, '../outputs');
app.use('/outputs', express.static(outputsPath));

// ---------------------------------------------------------------------------
// WebSocket proxy — bridge ComfyUI's WS events to connected frontend clients
// ---------------------------------------------------------------------------

  const clientId = uuidv4();
  console.log(`[WS] Frontend client connected — clientId: ${clientId}`);

  // Open a dedicated WS connection to ComfyUI for this client
  const comfySocket = new WebSocket(`${COMFYUI_WS_URL}/ws?clientId=${clientId}`);

  comfySocket.on('open', () => {
    console.log(`[WS] Connected to ComfyUI for clientId: ${clientId}`);
  });

  // Forward every ComfyUI message straight to the frontend client
  comfySocket.on('message', (data) => {
    const message = JSON.parse(data);
    if (message.type === 'status') {
      const statusMessage = message.data.status.exec_info
        console.log(statusMessage)
    }
    if (message.type === 'progress') {
        const value = message.data.value;
        const max = message.data.max;
        try {
            const progress = (value / max) * 100;
            console.log({ progress });
        } catch (error) {
            console.log({ error: "failed to calculate progress" });
        }
    }
    if (message.type === 'executed') {
      console.log({ executed: JSON.stringify(message.data, null, 2)})
    }
  });

  comfySocket.on('error', (err) => {
    console.error('[WS] ComfyUI socket error:', err.message);
  });

  comfySocket.on('close', () => {
    console.log(`[WS] ComfyUI socket closed for clientId: ${clientId}`);
    // if (clientSocket.readyState === WebSocket.OPEN) clientSocket.close();
  });

// ---------------------------------------------------------------------------
// POST /api/prompt — inject params into workflow and submit to ComfyUI
// Body: { prompt, image, audio }
//   prompt  → node 340:319 (PrimitiveStringMultiline — text prompt)
//   image   → node 269     (LoadImage — input image filename)
//   audio   → node 276     (LoadAudio — input audio filename)
// ---------------------------------------------------------------------------

app.post('/api/prompt', async (req, res) => {
  try {
    console.log(req.body)
    const { prompt, image, audio } = req.body;

    if (!prompt && !image && !audio) {
      return res.status(400).json({ error: 'At least one of prompt, image, or audio is required.' });
    }

    // Read and clone the workflow file fresh for every request
    const workflowPath = path.join(__dirname, 'workflow', 'video leap sync.json');
    const workflowData = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

    // Inject text prompt → node 340:319
    if (prompt && workflowData['340:319']?.inputs) {
      workflowData['340:319'].inputs.value = prompt;
    }

    // Inject image filename → node 269 (LoadImage)
    if (image && workflowData['269']?.inputs) {
      workflowData['269'].inputs.image = image;
    }

    // Inject audio filename → node 276 (LoadAudio)
    if (audio && workflowData['276']?.inputs) {
      workflowData['276'].inputs.audio = audio;
      workflowData['276'].inputs.audioUI = `/api/view?filename=${encodeURIComponent(audio)}&type=input&subfolder=&rand=${Math.random()}`;
    }

    const response = await axios.post(`${COMFYUI_URL}/prompt`, {
      prompt: workflowData,
    });

    console.log(`[API] Prompt queued — prompt_id: ${response.data.prompt_id}`);
    res.json(response.data);
  } catch (error) {
    console.error('[API] Failed to submit prompt:', error?.response?.data || error.message);
    res.status(500).json({ error: 'Failed to queue generation' });
  }
});

app.get('/api/file/:promptId', async (req, res) => {
  try {
    const response = await axios.get(`${COMFYUI_URL}/history/${req.params.promptId}`);
    const videoData =response.data[req.params.promptId].outputs['341'].images[0].filename;
    res.json({videoData});
  } catch (error) {
    console.error('[API] Failed to fetch file:', error?.response?.data || error.message);
    res.status(500).json({ error: 'Failed to fetch file' });
  }
})

// ---------------------------------------------------------------------------
// GET /api/history/:promptId — fetch generation result from ComfyUI
// ---------------------------------------------------------------------------
app.get('/api/history/:promptId', async (req, res) => {
  try {
    const { promptId } = req.params;
    const response = await axios.get(`${COMFYUI_URL}/history/${promptId}`);
    res.json(response.data);
  } catch (error) {
    console.error('[API] Failed to fetch history:', error?.response?.data || error.message);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// ---------------------------------------------------------------------------
// GET /api/queue — check current queue status
// ---------------------------------------------------------------------------
app.get('/api/queue', async (req, res) => {
  try {
    const response = await axios.get(`${COMFYUI_URL}/queue`);
    res.json(response.data);
  } catch (error) {
    console.error('[API] Failed to fetch queue:', error?.response?.data || error.message);
    res.status(500).json({ error: 'Failed to fetch queue' });
  }
});

// ---------------------------------------------------------------------------
// GET /api/view — proxy ComfyUI file view endpoint (images/audio preview)
// ---------------------------------------------------------------------------
app.get('/api/view', async (req, res) => {
  try {
    const response = await axios.get(`${COMFYUI_URL}/view`, {
      params: req.query,
      responseType: 'stream',
    });
    response.data.pipe(res);
  } catch (error) {
    console.error('[API] Failed to proxy view:', error?.response?.data || error.message);
    res.status(500).json({ error: 'Failed to proxy file view' });
  }
});

// ---------------------------------------------------------------------------
// Start server
// ---------------------------------------------------------------------------
server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`WebSocket proxy ready at ws://localhost:${PORT}/ws`);
});
