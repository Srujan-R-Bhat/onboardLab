# Flagsmith Configuration Guide for OnboardLab

This document provides the exact steps required to configure your Flagsmith Development environment for the OnboardLab experiment.

## Prerequisites

- Flagsmith account with access to Experimentation features (beta)
- Project: `OnboardLab`
- Environment: `Development`
- Client-side Environment Key: `7dLRWDX2oqaeRBktDQdDwR`

## Step 1: Connect Warehouse (Required for Experimentation)

Experimentation events require a connected warehouse to ingest events.

1. Navigate to your Flagsmith project
2. Go to **Environment Settings → Warehouse**
3. Select **Flagsmith** as the warehouse
4. Click **Connect**
5. Wait for the connection to be established

**Why this is required:** Without a connected warehouse, the event ingestion service rejects all exposure and conversion events.

## Step 2: Create the Feature Flag

The experiment requires a multivariate feature flag to serve different variants.

1. Go to **Features** in your Flagsmith project
2. Click **Create Feature**
3. Configure:
   - **Name:** `onboarding_experience`
   - **Type:** Select **Multivariate**
   - **Default value:** `minimal`
4. Click **Create Feature**

## Step 3: Configure Multivariate Options

Add the variant options to the feature flag.

1. Open the `onboarding_experience` feature
2. Go to the **Multivariate Options** section
3. Click **Add Option**
4. Create first option:
   - **Key:** `minimal`
   - **Label:** `Minimal` (Control)
   - **Default value:** `minimal`
5. Click **Add Option** again
6. Create second option:
   - **Key:** `guided`
   - **Label:** `Guided` (Treatment)
   - **Default value:** `guided`
7. Save the feature

**Important:** Each option must have a **key** (the internal identifier) and a **label** (the display name). The key is used for variant assignment and exposure attribution.

## Step 4: Enable the Feature

Ensure the feature is enabled for the Development environment.

1. In the `onboarding_experience` feature
2. Verify the toggle for **Development** environment is **ON**
3. If OFF, click to enable it

## Step 5: Create the Experiment Metric

Metrics define what conversion events to track.

1. Go to **Experimentation** → **Metrics**
2. Click **Create Metric**
3. Configure:
   - **Name:** `onboarding_completed`
   - **Aggregation:** `occurrence`
   - **Direction:** `up`
   - **Event name:** `onboarding_completed` (must match exactly, case-sensitive)
4. Click **Create**

**Important:** The event name must exactly match what the application sends via `flagsmith.trackEvent('onboarding_completed')`.

## Step 6: Create the Experiment

Now create the actual experiment that ties everything together.

1. Go to **Experimentation** → **Experiments**
2. Click **Create Experiment**
3. Configure:
   - **Name:** `Onboarding Experience Test`
   - **Feature:** Select `onboarding_experience`
   - **Hypothesis:** A guided onboarding experience increases onboarding completion compared with a minimal onboarding experience
   - **Metrics:** Select `onboarding_completed`
   - **Expected direction:** `increase`
4. Configure **Experiment Rollout:**
   - **Enabled:** Check this box
   - **Rollout percentage:** `100`
   - **Feature state value:**
     - **Type:** `string`
     - **Value:** `minimal` (this is the control)
   - **Multivariate feature state values:**
     - Add `minimal` option with **percentage allocation:** `50`
     - Add `guided` option with **percentage allocation:** `50`
5. Click **Create** (do NOT start yet)

## Step 7: Start the Experiment

Once configured, start the experiment to begin serving variants.

1. In the experiment details page
2. Click **Start Experiment**
3. Confirm the start
4. Verify the status shows **Running**

**Important:** Starting the experiment locks the flag configuration. Make sure all settings are correct before starting.

## Verification Steps

After completing the configuration, verify:

1. **Feature exists:** Go to Features → `onboarding_experience` should be listed
2. **Multivariate options:** The feature should have `minimal` and `guided` options
3. **Metric exists:** Go to Experimentation → Metrics → `onboarding_completed` should be listed
4. **Experiment exists:** Go to Experimentation → Experiments → `Onboarding Experience Test` should be listed
5. **Experiment running:** The experiment status should show "Running"
6. **Warehouse connected:** Project Settings → Warehouse should show "Connected"

## Testing the Configuration

### Test 1: Application Connection

1. Refresh the OnboardLab application
2. The dashboard should show:
   - Status: "Connected to Flagsmith" (green dot)
   - Data source: "Live Flagsmith Experimentation"
3. If it shows "Connected - Experiment Not Configured", the flag is missing or not multivariate

### Test 2: Variant Assignment

1. Open browser console (F12)
2. Navigate to Onboarding Demo
3. Check console logs:
   - Should see: "Assigned variant from Flagsmith: minimal" or "guided"
   - Should see: "Exposure event recorded automatically"
4. If you see "using fallback", the flag is not configured correctly

### Test 3: Exposure Tracking

1. After loading the demo, check Flagsmith dashboard
2. Go to Experimentation → Experiments → Your experiment
3. Click the **Exposures** tab
4. You should see an exposure for your user ID with the assigned variant

### Test 4: Conversion Tracking

1. Complete the onboarding in the demo
2. Check console logs:
   - Should see: "Conversion event tracked to Flagsmith: onboarding_completed"
3. Check Flagsmith dashboard:
   - Go to Experimentation → Experiments → Your experiment
   - Click the **Events** tab
   - You should see an `onboarding_completed` event for your user ID

## Troubleshooting

### Issue: "Connected - Experiment Not Configured"

**Cause:** The `onboarding_experience` feature does not exist or is not multivariate.

**Solution:**
- Verify the feature exists in Features page
- Verify it is configured as Multivariate (not Boolean)
- Verify it has multivariate options with keys `minimal` and `guided`

### Issue: No exposures in Flagsmith dashboard

**Cause:** Multiple possible causes:
- Warehouse not connected
- User not identified
- Variations don't have labels
- User outside experiment rollout
- Events not flushed

**Solution:**
- Verify warehouse is connected in Project Settings
- Check console for user identification logs
- Verify each multivariate option has a label (not just a key)
- Verify experiment rollout is 100%
- Check that `flushEvents()` is called after tracking

### Issue: No conversions in Flagsmith dashboard

**Cause:** Event name mismatch or warehouse not connected.

**Solution:**
- Verify metric event name is exactly `onboarding_completed` (case-sensitive)
- Verify warehouse is connected
- Check console for conversion tracking logs
- Verify `flushEvents()` is called

### Issue: Application uses fallback mode

**Cause:** `getExperimentFlag()` returns null or undefined.

**Solution:**
- Verify the feature exists and is enabled
- Verify the feature is multivariate
- Verify the experiment is running
- Check browser console for specific error messages

## Account Limitations

If your Flagsmith account does not support experimentation:

1. The application will fall back to hash-based variant assignment
2. Exposures and conversions will NOT be tracked to Flagsmith
3. The dashboard will show "Local Fallback (Hash-based)" as data source
4. You can still use the application for demonstration purposes
5. The Python simulator can run with `--no-events` flag

To check if experimentation is available:
- Look for "Experimentation" in the Flagsmith navigation
- If not visible, your account/plan may not support it
- Experimentation is currently in beta and may require specific plan tiers

## Summary

The application now correctly:
- Checks if the experiment flag exists before claiming "Connected"
- Shows "Connected - Experiment Not Configured" if flag is missing
- Uses hash-based fallback when experiment is not available
- Only tracks conversions to Flagsmith when using real experimentation
- Persists local data across page refreshes
- Clearly distinguishes between Flagsmith data and local fallback data

Once you complete the above configuration steps, the application will use genuine Flagsmith experimentation with real exposure and conversion tracking.
