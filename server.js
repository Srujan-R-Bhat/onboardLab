const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
require('dotenv').config();

// Configuration from environment variables
const PORT = process.env.PROXY_PORT || 3001;
const HOST = process.env.PROXY_HOST || 'localhost';
const ENVIRONMENT_KEY = process.env.FLAGSMITH_SERVER_KEY;
const EXPERIMENT_ID = process.env.FLAGSMITH_EXPERIMENT_ID;

// Fail if environment key is missing
if (!ENVIRONMENT_KEY) {
    console.error('ERROR: FLAGSMITH_SERVER_KEY environment variable is required');
    console.error('Set it in your .env file: FLAGSMITH_SERVER_KEY=your_environment_key');
    process.exit(1);
}

if (!EXPERIMENT_ID) {
    console.error('ERROR: FLAGSMITH_EXPERIMENT_ID environment variable is required');
    console.error('Set it in your .env file: FLAGSMITH_EXPERIMENT_ID=your_experiment_id');
    process.exit(1);
}

const app = express();

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Proxy endpoint for Flagsmith experiment results using CLI
app.get('/api/experiment-results', async (req, res) => {
    console.log(`[${new Date().toISOString()}] Fetching experiment results for ID: ${EXPERIMENT_ID}`);
    
    const command = `flagsmith api api/v1/environments/${ENVIRONMENT_KEY}/experiments/${EXPERIMENT_ID}/results/`;
    
    exec(command, { timeout: 30000 }, (error, stdout, stderr) => {
        if (error) {
            console.error('Error executing CLI command:', error);
            if (error.killed) {
                res.status(504).json({ error: 'Request timeout - Flagsmith CLI took too long' });
            } else {
                res.status(500).json({ error: 'Failed to fetch from Flagsmith CLI', details: error.message });
            }
            return;
        }
        
        if (stderr && stderr.trim()) {
            console.error('CLI stderr:', stderr);
            res.status(500).json({ error: 'CLI error', details: stderr });
            return;
        }
        
        if (!stdout || !stdout.trim()) {
            console.error('CLI returned empty output');
            res.status(500).json({ error: 'Empty response from Flagsmith CLI' });
            return;
        }
        
        try {
            const jsonData = JSON.parse(stdout);
            console.log(`[${new Date().toISOString()}] Successfully fetched results`);
            res.json(jsonData);
        } catch (parseError) {
            console.error('Error parsing JSON:', parseError);
            console.error('Raw stdout:', stdout);
            res.status(500).json({ error: 'Failed to parse CLI response', details: parseError.message });
        }
    });
});

app.listen(PORT, HOST, () => {
    console.log(`Proxy server running on http://${HOST}:${PORT}`);
    console.log(`Environment Key: ${ENVIRONMENT_KEY}`);
    console.log(`Experiment ID: ${EXPERIMENT_ID}`);
});
