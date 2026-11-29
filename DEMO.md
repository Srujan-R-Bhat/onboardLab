# OnboardLab Demo Guide

This guide provides step-by-step instructions to reproduce the OnboardLab demo for the WeMakeDevs Flagsmith Hackathon.

## Prerequisites

- Node.js (v14 or higher) and npm installed
- Python 3 and pip installed
- Flagsmith CLI installed and authenticated: `flagsmith login`
- A Flagsmith account with experiment 1698 configured

## Setup (from a clean clone)

1. **Clone the repository:**
   ```bash
   cd /path/to/OnboardLab
   ```

2. **Install Node.js dependencies:**
   ```bash
   npm install
   ```
   *Verified: installs express, cors, dotenv, http-server*

3. **Install Python dependencies:**
   ```bash
   pip3 install flagsmith
   ```
   *Verified: installs flagsmith 6.7.0 and dependencies*

4. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` with your Flagsmith keys:
   ```
   FLAGSMITH_ENVIRONMENT_KEY=your_client_side_key_here
   FLAGSMITH_SERVER_KEY=your_server_side_key_here
   FLAGSMITH_EXPERIMENT_ID=1698
   ```
   
   *Note: Do not commit .env to git*

## Running the Demo

### Step 1: Start the frontend

In Terminal 1:
```bash
npm start
```
*Verified: starts http-server on port 8080 and opens browser*

### Step 2: Start the proxy server

In Terminal 2:
```bash
npm run proxy
```
*Verified: starts proxy server on port 3001*

### Step 3: Verify the application

1. Open http://localhost:8080 in your browser
2. You should see the OnboardLab dashboard
3. Check the connection status - it should show "Connected to Flagsmith"
4. Navigate to the Results page
5. The Flagsmith Results panel should show current experiment data

### Step 4: Generate simulated traffic

In Terminal 3:
```bash
python3 simulator/simulator.py --key "$FLAGSMITH_SERVER_KEY" --count 300 --scenario guided_wins
```

*What this does:*
- Generates 300 synthetic user IDs
- Calls Flagsmith SDK to assign each user to minimal or guided variant
- Simulates conversions based on the guided_wins scenario (45% vs 65% rates)
- Tracks conversion events through Flagsmith
- Flushes events at the end

*Expected output:*
- Progress updates every 10 users
- Final results showing participants and conversions per variant
- "Flushed remaining events" message

### Step 5: Refresh Flagsmith results

Wait 30-60 seconds for events to be ingested, then run:
```bash
flagsmith api api/v1/environments/$FLAGSMITH_SERVER_KEY/experiments/1698/results/refresh/ -X POST
```

*Verified: Triggers a results refresh in Flagsmith*

### Step 6: View updated results

1. Refresh the Results page in your browser
2. The Flagsmith Results panel should now show:
   - Last refreshed timestamp
   - Participants per variant (should be ~150 each)
   - Conversions per variant (guided should be higher)
   - Conversion rates
   - Absolute difference (percentage points)
   - Relative lift
   - Exposure split bar
   - "✅ Sufficient data collected" status (thresholds met)
   - Win probability and credible interval (if Flagsmith has computed inference, otherwise "—")
   - Plain-English interpretation distinguishing observed vs. statistical conclusions

## Demo Script (What to Say)

### Introduction
"OnboardLab is an A/B testing platform that demonstrates how product teams can experiment with different onboarding experiences using Flagsmith. We're testing whether a guided onboarding experience increases completion rates compared to a minimal onboarding experience."

### Architecture
"The application has three main components:
1. A frontend built with vanilla JavaScript that shows the onboarding variants
2. A Node.js proxy server that authenticates Flagsmith API calls
3. A Python traffic simulator that generates synthetic traffic for demonstration"

### About the Simulator
"The Python simulator uses the actual Flagsmith SDK for variant assignment and event tracking. It doesn't fabricate results - it makes real SDK calls to Flagsmith. The conversion rates are assumptions for demonstration purposes. In the guided_wins scenario, we assume 45% conversion for minimal and 65% for guided."

### About the Results
"The results panel shows data directly from Flagsmith's API. We can see participants, conversions, conversion rates, absolute difference in percentage points, and relative lift. The panel also shows the last refreshed timestamp so we know how fresh the data is. Flagsmith computes win probability and credible intervals using Bayesian analysis when enough data is collected. The thresholds are 50 participants and 5 conversions per variant. The interpretation section clearly distinguishes between observed differences in the sample and statistical conclusions from Flagsmith's analysis."

### About Null Scenario
"The simulator also supports a null scenario with 50% vs 50% conversion rates. However, we don't run both scenarios against the same experiment - that would mix incompatible assumptions. To demonstrate both, you would create a separate Flagsmith experiment for each scenario."

## Troubleshooting

### Proxy not running
- Verify `npm run proxy` is running in a separate terminal
- Check that FLAGSMITH_SERVER_KEY is set in .env
- Test with `curl localhost:3001/health`

### Events not appearing in results
- Wait 30-60 seconds for event ingestion
- Run the refresh command: `flagsmith api api/v1/environments/$FLAGSMITH_SERVER_KEY/experiments/1698/results/refresh/ -X POST`
- Note: The refresh endpoint has a 5-minute rate limit

### Inference fields showing as "—"
- Flagsmith inference computation may take time after thresholds are met
- Check the Flagsmith dashboard for the experiment's results page
- This is a known limitation of the beta experimentation feature

## Current Experiment Status

As of the last check (2026-11-29 11:36 UTC):
- **Experiment ID:** 1698
- **Flag:** onboarding_experience
- **Metric:** onboarding_completed
- **Variants:** minimal (control), guided (treatment)
- **Allocation:** 50/50

**Latest Results (after 300 simulated users):**
- **Guided:** 164 participants, 117 conversions (71.3%)
- **Minimal:** 145 participants, 70 conversions (48.3%)
- **Inference:** Not yet computed by Flagsmith (fields are null)

## Notes for Judges

1. **No Fabricated Data:** All numbers displayed as Flagsmith data come from the Flagsmith API response. The simulator generates synthetic traffic but uses real SDK calls.

2. **Experiment 1698:** This demo uses a specific Flagsmith experiment. The simulator's guided_wins scenario has been run against this experiment to generate the results shown.

3. **Conversion Rate Assumptions:** The 45% vs 65% rates in the simulator are assumptions for demonstration. They are not based on real user behavior data.

4. **Inference Computation:** Flagsmith's Bayesian analysis (win probability, credible intervals) may not be immediately available after thresholds are met. This is a limitation of the beta experimentation feature.

5. **Proxy Authentication:** The proxy server uses the Flagsmith CLI for authentication. This requires `flagsmith login` to be run on the hosting machine.
