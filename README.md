# OnboardLab

OnboardLab is an interactive A/B testing platform that demonstrates how product teams can experiment with different onboarding experiences using Flagsmith. This project was built for the WeMakeDevs Flagsmith Hackathon — Track 01: Test Something Real.

## Project Objective

**Hypothesis:** A guided onboarding experience increases onboarding completion compared with a minimal onboarding experience.

The application implements a real A/B test with two variants:
- **minimal (Control):** A simple onboarding screen with minimal instructions
- **guided (Treatment):** A structured onboarding experience with progress indicators, helpful explanations, and a checklist

Users interact with the onboarding experience, and the application records experiment exposures and conversion events through Flagsmith's experimentation infrastructure.

## Technology Stack

- **HTML5** - Structure
- **CSS3** - Styling with modern CSS features
- **Vanilla JavaScript** - Application logic
- **Flagsmith JavaScript SDK** (`@flagsmith/flagsmith`) - Feature flags and experimentation
- **Python** - Traffic simulator (optional)

## Why Flagsmith is Central to This Project

Flagsmith is not just a configuration tool in this project—it is the core experimentation engine:

1. **Variant Assignment:** Users are assigned to `minimal` or `guided` variants through Flagsmith's multivariate flag evaluation
2. **Exposure Tracking:** When a user experiences a variant, the exposure is automatically recorded via `getExperimentFlag()`
3. **Conversion Tracking:** When a user completes onboarding, the conversion event is tracked via `trackEvent()`
4. **Results Aggregation:** All experiment data flows through Flagsmith's event ingestion and analytics system

The application does not implement a custom A/B testing engine. All experimentation logic relies on Flagsmith's official SDK and APIs.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Browser (User)                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │  index.html  │  │    app.js    │  │ Flagsmith SDK│     │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘     │
│         │                  │                  │              │
│         └──────────────────┴──────────────────┘              │
│                            │                                 │
└────────────────────────────┼─────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│                   Flagsmith Cloud API                        │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  • Feature Flag Evaluation (onboarding_experience)    │  │
│  │  • Exposure Recording ($flag_exposure events)         │  │
│  │  • Conversion Tracking (onboarding_completed events)  │  │
│  │  • Results Aggregation & Analysis                    │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                             ▲
                             │
┌────────────────────────────┼─────────────────────────────────┐
│                    Proxy Server (Node.js)                    │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  server.js - Authenticated API calls via CLI          │  │
│  │  Endpoint: /api/experiment-results                    │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                             ▲
                             │
┌─────────────────────────────────────────────────────────────┐
│              Python Traffic Simulator (Optional)             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  simulator.py - Generates synthetic traffic           │  │
│  │  • Variant assignment via Flagsmith SDK              │  │
│  │  • Conversion tracking (assumed rates)                │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## What Flagsmith Does Here

This project relies entirely on Flagsmith for experimentation functionality:

- **Feature Flag Management:** The `onboarding_experience` multivariate flag is defined and managed in Flagsmith
- **Variant Allocation:** Flagsmith's SDK handles random variant assignment (50/50 split)
- **Exposure Tracking:** The JavaScript SDK automatically records `$flag_exposure` events when `getExperimentFlag()` is called
- **Event Ingestion:** All conversion events (`onboarding_completed`) are sent to Flagsmith's event ingestion service
- **Results Calculation:** Flagsmith computes conversion rates, win probabilities, and credible intervals using Bayesian analysis
- **Sample Ratio Monitoring:** Flagsmith detects sample ratio mismatches (SRM) that could indicate implementation issues

The application only displays results fetched from Flagsmith's API. No statistical calculations are performed locally.

## Installation

### Prerequisites

- Node.js (v14 or higher) and npm
- Python 3 (for the traffic simulator, optional)
- A Flagsmith account with a configured project

### Setup Steps

1. **Clone or navigate to the project directory:**
   ```bash
   cd /path/to/OnboardLab
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Flagsmith environment keys:**
   
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and add your Flagsmith keys:
   ```
   FLAGSMITH_ENVIRONMENT_KEY=your_client_side_key_here
   FLAGSMITH_SERVER_KEY=your_server_side_key_here
   FLAGSMITH_EXPERIMENT_ID=your_experiment_id_here
   ```
   
   Get the keys from your Flagsmith dashboard:
   - Client-side Environment Key: Project → Environment → Settings → Client-side Environment Key
   - Server-side Environment Key: Project → Environment → Settings → Server-side Environment Key
   - Experiment ID: Project → Environment → Experimentation → Experiments → Click on your experiment → The ID is in the URL
   
   **Note:** The web application will prompt for the client-side key if not configured in `.env`. The key is stored locally in your browser's localStorage for convenience.

4. **Start the development server:**
   ```bash
   npm start
   ```
   
   This will start a local HTTP server on port 8080 and open the application in your browser.

5. **Start the proxy server (in a separate terminal):**
   ```bash
   npm run proxy
   ```
   
   This starts the proxy server on port 3001 for authenticated Flagsmith API access. The proxy is required for the Results page to display live experiment data.

## Flagsmith Configuration

### Required Setup in Flagsmith Dashboard

Before running the application, configure your Flagsmith project:

1. **Create a Project:**
   - Project name: `OnboardLab`
   - Environment: `Development`

2. **Enable Warehouse:**
   - Go to Environment Settings → Warehouse
   - Enable "Flagsmith" as the warehouse (required for experimentation events)

3. **Create the Feature Flag:**
   - Feature name: `onboarding_experience`
   - Type: Multivariate
   - Remote config value: `minimal` (default)

4. **Create Multivariate Options:**
   - Option 1: `minimal` (Control)
   - Option 2: `guided` (Treatment)

5. **Configure Distribution:**
   - Set allocation: 50% minimal, 50% guided

6. **Create the Experiment Metric:**
   - Go to Experimentation → Metrics
   - Create metric: `onboarding_completed`
   - Aggregation: `occurrence`
   - Direction: `up`
   - Event name: `onboarding_completed` (case-sensitive)

7. **Create the Experiment:**
   - Go to Experimentation → Experiments
   - Create experiment
   - Feature: `onboarding_experience`
   - Metric: `onboarding_completed`
   - Expected direction: `increase`
   - Set rollout percentage: 100%
   - Configure multivariate allocations (50% each)
   - Start the experiment

### Getting Your Environment Key

1. Navigate to your Flagsmith project
2. Select the `Development` environment
3. Go to Settings
4. Copy the "Client-side Environment Key"
5. Add it to your `.env` file or enter it in the application prompt

## How the Experiment Works

### 1. User Identification

When a user visits the application:
- A unique user ID is generated and stored in localStorage
- The user is identified to Flagsmith via `flagsmith.identify(userId)`

### 2. Variant Assignment

The application calls:
```javascript
const flag = flagsmith.getExperimentFlag('onboarding_experience');
```

This call:
- Evaluates the flag for the identified user
- Automatically records an exposure event in Flagsmith
- Returns the assigned variant (`minimal` or `guided`)

### 3. Onboarding Experience

Based on the assigned variant:
- **minimal:** Shows a simple welcome screen with a "Get Started" button
- **guided:** Shows a structured checklist with progress indicators

### 4. Conversion Tracking

When the user completes onboarding:
```javascript
flagsmith.trackEvent('onboarding_completed');
await flagsmith.flushEvents();
```

This sends a conversion event to Flagsmith, which is attributed to the user's exposure.

### 5. Results

Results are available in:
- The application's Dashboard and Results pages (shows actual Flagsmith experiment data)
- The Flagsmith dashboard (shows real experiment data)

**Important:** The application displays only actual Flagsmith experiment data. Simulated data from the web simulator is isolated and does not pollute live results.

## Using the Application

### Dashboard

The dashboard shows:
- Connection status to Flagsmith
- Total participants and conversions
- Overall conversion rate
- Experiment status
- Variant distribution

### Experiment Page

View experiment configuration:
- Hypothesis
- Variants (Control/Treatment)
- Allocation percentages
- Primary metric
- Flagsmith configuration details
- Experiment lifecycle visualization showing how Flagsmith powers the entire flow

### Onboarding Demo

Experience the onboarding variants:
- Click "Restart Demo" to reset and try again
- The variant is determined by Flagsmith
- Complete the onboarding to record a conversion

### Results Page

View experiment results:
- Participants per variant (from Flagsmith API)
- Conversions per variant (from Flagsmith API)
- Conversion rates
- Absolute difference (percentage points)
- Relative lift
- Win probability and 95% credible intervals (when Flagsmith computes inference)
- Exposure split visualization
- Data collection status and thresholds
- Plain-English interpretation of observed results
- Last refreshed timestamp

**Note:** Results are fetched from the Flagsmith API via a local proxy server. The application distinguishes between observed differences in the sample and statistical conclusions from Flagsmith's Bayesian analysis.

### Traffic Simulator

The Results page displays instructions for running the Python simulator to generate synthetic traffic for demonstration purposes. The web application no longer includes a client-side simulator.

**Important:**
- The Python simulator uses the actual Flagsmith SDK for variant assignment and event tracking
- Conversion rates are assumptions for demonstration purposes only
- It does NOT fabricate results or bypass Flagsmith
- See the Python Traffic Simulator section below for usage

## Python Traffic Simulator

For more realistic simulation using the Flagsmith Python SDK:

### Install Python Dependencies

```bash
pip install flagsmith
```

### Run the Simulator

```bash
python3 simulator/simulator.py --key YOUR_ENVIRONMENT_KEY --count 100 --scenario guided_wins
```

**Options:**
- `--key`: Flagsmith environment key (required)
- `--count`: Number of users to simulate (default: 100)
- `--scenario`: Conversion rate scenario - `guided_wins` (45%/65% rates, default) or `null` (50%/50%)
- `--batch-size`: Batch size for event flushing (default: 10)
- `--no-events`: Disable event tracking for testing

**Important Note on Scenarios:**
- The `guided_wins` scenario assumes guided performs better (45% vs 65% conversion rates)
- The `null` scenario assumes equal performance (50% vs 50% conversion rates)
- **Do not run both scenarios against the same experiment** - this would mix incompatible conversion assumptions
- To demonstrate both scenarios, create a separate Flagsmith experiment for each scenario
- This demo uses experiment 1698 with the `guided_wins` scenario only

**How it works:**
1. Generates synthetic user IDs
2. Calls Flagsmith SDK to assign variants (real SDK calls)
3. Simulates conversions based on variant-specific rates (assumptions for demonstration)
4. Tracks conversion events through Flagsmith
5. Reports aggregate results

**Important:** The simulator uses actual Flagsmith SDK calls for variant assignment and event tracking. Conversion rates are assumptions for demonstration purposes only. It does not fabricate results or bypass Flagsmith.

## Event Tracking Explanation

### Exposure Events

Exposures are recorded automatically when `getExperimentFlag()` is called:

```javascript
const flag = flagsmith.getExperimentFlag('onboarding_experience');
```

This fires a `$flag_exposure` event with the variant as the value. Exposures are:
- Deduplicated per identity
- Only recorded for users enrolled in the experiment
- Required for conversion attribution

### Conversion Events

Conversions are tracked manually when the user completes onboarding:

```javascript
flagsmith.trackEvent('onboarding_completed');
```

This sends an event that:
- Must match the metric's event name exactly (case-sensitive)
- Is attributed to the user's first exposure
- Aggregates in the Flagsmith dashboard

### Event Buffering

The Flagsmith SDK buffers events and sends them in batches (default: every 10 seconds). The application calls `flushEvents()` before important transitions to ensure events are sent.

## Limitations and Assumptions

### Current Limitations

1. **Statistical Significance:** The application does not calculate statistical significance. This requires sufficient sample size and appropriate statistical methods (e.g., Bayesian analysis as used by Flagsmith).

2. **Client-Side Simulator:** The web-based simulator is limited and does not use the Flagsmith SDK for variant assignment. Use the Python simulator for realistic simulation.

3. **User Identity:** The application uses localStorage for user identity persistence. Clearing browser storage will generate a new user ID.

4. **Environment Key Security:** The environment key is stored in localStorage for convenience. In production, this should be handled more securely.

5. **Proxy Server:** The application requires a local Node.js proxy server to fetch experiment results from Flagsmith (for authentication purposes).

### Assumptions

1. **Flagsmith Plan:** The project assumes access to Flagsmith's experimentation features (available on paid plans or during beta).

2. **Warehouse Configuration:** The project assumes the Flagsmith warehouse is connected (required for event ingestion).

3. **Experiment Configuration:** The project assumes the experiment is properly configured in the Flagsmith dashboard before running.

4. **SDK Version:** The project uses Flagsmith JavaScript SDK v12.5.0, which supports experimentation features.

## Project Structure

```
OnboardLab/
├── index.html              # Main application HTML
├── styles.css              # Application styling
├── app.js                  # Main application logic
├── config.js               # Flagsmith environment key configuration
├── server.js               # Proxy server for Flagsmith API
├── package.json            # Node.js dependencies
├── .gitignore              # Git ignore rules
├── .env.example            # Environment variables template
├── .env                    # Environment variables (not committed)
├── README.md               # This file
├── FLAGSMITH_CONFIGURATION.md  # Detailed Flagsmith setup guide
└── simulator/
    └── simulator.py        # Python traffic simulator
```

## Testing the Application

### Manual Testing Checklist

1. **Installation:**
   - [ ] Dependencies installed successfully
   - [ ] Development server starts without errors
   - [ ] Application loads in browser

2. **Flagsmith Integration:**
   - [ ] Environment key accepted
   - [ ] Connection status shows "Connected"
   - [ ] No console errors from Flagsmith SDK

3. **Flag Evaluation:**
   - [ ] Variant is assigned (minimal or guided)
   - [ ] Variant is consistent for the same user
   - [ ] Different users may get different variants

4. **Exposure Tracking:**
   - [ ] Check Flagsmith dashboard → Exposures panel
   - [ ] Exposures appear for identified users
   - [ ] Variant is correctly attributed

5. **Conversion Tracking:**
   - [ ] Complete onboarding in the demo
   - [ ] Check Flagsmith dashboard → Events
   - [ ] `onboarding_completed` event appears
   - [ ] Event is attributed to the exposure

6. **Onboarding Variants:**
   - [ ] Minimal variant displays correctly
   - [ ] Guided variant displays correctly
   - [ ] Guided variant shows progress indicators
   - [ ] Completion button works in both variants

7. **Simulator:**
   - [ ] Client-side simulator runs
   - [ ] Python simulator installs and runs
   - [ ] Simulator uses Flagsmith SDK calls
   - [ ] Results appear in Flagsmith dashboard

8. **Dashboard:**
   - [ ] Stats display correctly (from Flagsmith API)
   - [ ] Charts render properly
   - [ ] Navigation works between pages
   - [ ] Proxy server is running on port 3001
   - [ ] No simulated data appears in live results

## Troubleshooting

### Connection Issues

**Problem:** "Connection Error" status

**Solutions:**
- Verify your environment key is correct
- Check that the Flagsmith warehouse is connected
- Ensure the experiment is running in Flagsmith
- Check browser console for SDK errors

### No Variant Assigned

**Problem:** Variant shows "Loading..." or fallback

**Solutions:**
- Verify the `onboarding_experience` flag exists
- Check that multivariate options are configured
- Ensure the experiment is started
- Check that the user is identified

### Events Not Appearing

**Problem:** No exposures or conversions in Flagsmith dashboard

**Solutions:**
- Verify `enableEvents: true` in SDK initialization
- Check that warehouse is connected
- Ensure event names match exactly (case-sensitive)
- Call `flushEvents()` before page unload
- Check Flagsmith dashboard troubleshooting guide

### Proxy Issues

**Problem:** Results page shows "Proxy not running"

**Solutions:**
- Start the proxy server: `npm run proxy`
- Verify FLAGSMITH_SERVER_KEY is set in .env
- Check that the proxy is running on port 3001
- Test with `curl localhost:3001/health`

### Simulator Issues

**Problem:** Python simulator fails

**Solutions:**
- Install flagsmith package: `pip install flagsmith`
- Verify environment key is correct
- Check that experiment is configured
- Run with `--no-events` flag for testing without Flagsmith

## Known Limitations

1. **Proxy Server Dependencies:**
   - The proxy server uses the Flagsmith CLI to authenticate API calls
   - Requires `flagsmith login` to be run on the machine hosting the proxy
   - If CLI authentication is not configured, the proxy will fail to fetch results

2. **Flagsmith Experimentation Beta:**
   - The Flagsmith experimentation feature is in beta
   - API endpoints and behavior may change
   - Inference computation (win probability, credible intervals) may not be immediately available after thresholds are met
   - The `as_of` timestamp in results indicates when the data was last refreshed

3. **Simulator Conversion Rates:**
   - Conversion rates in the Python simulator are assumptions for demonstration purposes
   - The `guided_wins` scenario assumes 45% vs 65% conversion rates
   - The `null` scenario assumes 50% vs 50% conversion rates
   - These are not based on real user behavior data

4. **Experiment-Specific Results:**
   - This demo uses Flagsmith experiment ID 1698
   - Results shown are from this specific experiment only
   - The simulator's `guided_wins` scenario has been run against this experiment
   - Do not run the `null` scenario against the same experiment - it would mix incompatible assumptions

5. **Event Ingestion Latency:**
   - Events sent to Flagsmith may take time to appear in results
   - The CLI command `flagsmith api api/v1/environments/<key>/experiments/<id>/results/refresh/` can be used to refresh results
   - This refresh endpoint has a rate limit (once every 5 minutes)

## Hackathon Submission Notes

### What Was Implemented

1. **Complete A/B Testing Platform:**
   - Modern SaaS dashboard UI
   - Two functional onboarding variants
   - Real-time status indicators
   - Results visualization

2. **Flagsmith Integration:**
   - SDK initialization with event tracking
   - Experiment flag evaluation with exposure tracking
   - Conversion event tracking
   - User identity management

3. **Traffic Simulator:**
   - Python script using Flagsmith SDK
   - Real variant assignment via Flagsmith
   - Event tracking through Flagsmith infrastructure
   - Configurable user count

4. **Documentation:**
   - Comprehensive README
   - Setup instructions
   - Flagsmith configuration guide
   - Testing checklist

### Key Features

- **Real Experimentation:** Uses Flagsmith's actual experimentation infrastructure, not a fake A/B testing engine
- **Exposure Tracking:** Automatic exposure recording via `getExperimentFlag()`
- **Conversion Tracking:** Event tracking via `trackEvent()`
- **Stable Identities:** Consistent variant assignment per user
- **Modern UI:** Clean, professional dashboard design
- **Simulator:** Python script for generating demonstration data

### Account/API Limitations

If your Flagsmith account does not support experimentation:
- The application will fall back to hash-based variant assignment
- Exposures and conversions will not be recorded in Flagsmith
- The dashboard will show local/simulated data only
- The Python simulator can run with `--no-events` flag

### Remaining Work Before Submission

1. **Configure Flagsmith Project:**
   - Set up the `onboarding_experience` multivariate flag
   - Create the `onboarding_completed` metric
   - Create and start the experiment
   - Connect the warehouse

2. **Test with Real Data:**
   - Run the Python simulator with your environment key
   - Verify data appears in Flagsmith dashboard
   - Check exposures and conversions are recorded

3. **Demo Preparation:**
   - Test both onboarding variants
   - Prepare demo script
   - Document any issues encountered

## License

MIT License - Feel free to use this project as a reference for your own Flagsmith experimentation implementations.

## Support

For Flagsmith-specific issues, refer to:
- [Flagsmith Documentation](https://docs.flagsmith.com)
- [Flagsmith JavaScript SDK](https://docs.flagsmith.com/integrating-with-flagsmith/sdks/client-side-sdks/javascript)
- [Flagsmith Experimentation](https://docs.flagsmith.com/experimentation)
