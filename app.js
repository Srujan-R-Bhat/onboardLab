// OnboardLab - A/B Testing Platform
// Main application logic

class OnboardLab {
    constructor() {
        this.flagsmith = window.flagsmith;
        this.environmentKey = null;
        this.currentUser = null;
        this.currentVariant = null;
        this.onboardingCompleted = false;
        this.usingFlagsmithExperiment = false; // Track if we're using real Flagsmith experiment
        this.simulatedData = this.loadPersistedData();
        this.flagsmithData = null; // Store actual Flagsmith experiment results
        this.experimentId = 1698; // Experiment ID
        this.init();
    }

    async init() {
        this.setupNavigation();
        this.setupDemoControls();
        this.setupSimulator();
        
        // Get environment key from server or localStorage
        this.environmentKey = this.getEnvironmentKey();
        
        if (!this.environmentKey) {
            this.showKeyInput();
            return;
        }

        await this.initializeFlagsmith();
    }

    getEnvironmentKey() {
        // Try to get from injected config (from server)
        if (window.FLAGSMITH_ENVIRONMENT_KEY) {
            return window.FLAGSMITH_ENVIRONMENT_KEY;
        }
        // Try localStorage
        return localStorage.getItem('flagsmith_environment_key');
    }

    showKeyInput() {
        const modal = document.createElement('div');
        modal.className = 'key-modal';
        modal.innerHTML = `
            <div class="key-modal-content">
                <h2>Enter Flagsmith Environment Key</h2>
                <p>Please enter your Flagsmith Client-side Environment Key to continue.</p>
                <p class="hint">You can find this in your Flagsmith dashboard: Project → Environment → Settings → Client-side Environment Key</p>
                <input type="text" id="env-key-input" placeholder="Enter your key..." />
                <button id="save-key-btn" class="btn btn-primary">Save and Continue</button>
                <p class="note">Your key will be stored locally in your browser only.</p>
            </div>
        `;
        document.body.appendChild(modal);
        
        document.getElementById('save-key-btn').addEventListener('click', () => {
            const key = document.getElementById('env-key-input').value.trim();
            if (key) {
                localStorage.setItem('flagsmith_environment_key', key);
                this.environmentKey = key;
                modal.remove();
                this.initializeFlagsmith();
            }
        });
    }

    async initializeFlagsmith() {
        try {
            await this.flagsmith.init({
                environmentID: this.environmentKey,
                enableEvents: true,
                cacheFlags: true,
                onChange: (oldFlags, params) => {
                    console.log('Flags changed:', params);
                },
                onError: (error) => {
                    console.error('Flagsmith error:', error);
                    this.updateConnectionStatus('error');
                }
            });

            // Generate or retrieve user identity
            this.currentUser = this.getUserIdentity();
            await this.flagsmith.identify(this.currentUser);

            // Check if experiment flag exists before marking as connected
            const hasExperimentFlag = await this.checkExperimentFlagExists();
            
            if (hasExperimentFlag) {
                this.updateConnectionStatus('connected');
            } else {
                this.updateConnectionStatus('no-experiment');
            }
            
            console.log('About to call loadExperimentFlag...');
            this.loadExperimentFlag();
            console.log('After loadExperimentFlag, usingFlagsmithExperiment:', this.usingFlagsmithExperiment);
            if (this.usingFlagsmithExperiment) {
                console.log('Calling fetchExperimentResults...');
                await this.fetchExperimentResults();
            } else {
                console.log('Not fetching results - usingFlagsmithExperiment is false');
            }
            this.updateDashboard();
            
        } catch (error) {
            console.error('Failed to initialize Flagsmith:', error);
            this.updateConnectionStatus('error');
        }
    }

    getUserIdentity() {
        let userId = localStorage.getItem('onboardlab_user_id');
        if (!userId) {
            userId = 'user_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('onboardlab_user_id', userId);
        }
        return userId;
    }

    updateConnectionStatus(status) {
        const dot = document.getElementById('connection-status');
        const text = document.getElementById('connection-text');
        const dataSource = document.getElementById('data-source');
        
        dot.className = 'status-dot ' + status;
        
        switch (status) {
            case 'connected':
                text.textContent = 'Connected to Flagsmith';
                if (dataSource) dataSource.textContent = 'Live Flagsmith Experimentation';
                break;
            case 'no-experiment':
                text.textContent = 'Connected - Experiment Not Configured';
                dot.className = 'status-dot warning';
                if (dataSource) dataSource.textContent = 'Local Fallback (Hash-based)';
                break;
            case 'error':
                text.textContent = 'Connection Error - Check your environment key';
                if (dataSource) dataSource.textContent = 'Connection Failed';
                break;
            default:
                text.textContent = 'Connecting to Flagsmith...';
                if (dataSource) dataSource.textContent = 'Connecting...';
        }
    }

    async checkExperimentFlagExists() {
        try {
            const allFlags = this.flagsmith.getAllFlags();
            return allFlags && allFlags.onboarding_experience !== undefined;
        } catch (error) {
            console.error('Error checking flags:', error);
            return false;
        }
    }

    async loadExperimentFlag() {
        try {
            // Use getExperimentFlag to record exposure automatically
            const flag = this.flagsmith.getExperimentFlag('onboarding_experience');
            
            if (flag && flag.value) {
                this.currentVariant = flag.value;
                this.usingFlagsmithExperiment = true;
                console.log('Assigned variant from Flagsmith:', this.currentVariant);
                console.log('Experiment info:', flag.experiment);
                console.log('Exposure event recorded automatically');
            } else {
                // Fallback if experiment is not configured
                console.warn('Experiment flag not found or not configured, using fallback');
                this.currentVariant = this.getFallbackVariant();
                this.usingFlagsmithExperiment = false;
                console.log('Assigned variant from fallback:', this.currentVariant);
                console.log('No exposure event recorded (using hash-based fallback)');
            }
            
            this.updateVariantDisplay();
            this.renderOnboarding();
            
        } catch (error) {
            console.error('Error loading experiment flag:', error);
            this.currentVariant = this.getFallbackVariant();
            this.usingFlagsmithExperiment = false;
            this.updateVariantDisplay();
            this.renderOnboarding();
        }
    }

    getFallbackVariant() {
        // Simple hash-based fallback for demo purposes
        const userId = this.getUserIdentity();
        const hash = userId.split('').reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0), 0);
        return Math.abs(hash) % 2 === 0 ? 'minimal' : 'guided';
    }

    updateVariantDisplay() {
        const variantDisplay = document.getElementById('demo-variant');
        if (variantDisplay) {
            variantDisplay.textContent = this.currentVariant || 'Loading...';
        }
    }

    setupNavigation() {
        const navLinks = document.querySelectorAll('.nav-link');
        const pages = document.querySelectorAll('.page');

        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                const pageName = link.dataset.page;
                
                // Update nav links
                navLinks.forEach(l => l.classList.remove('active'));
                link.classList.add('active');
                
                // Update pages
                pages.forEach(page => {
                    page.classList.remove('active');
                    if (page.id === 'page-' + pageName) {
                        page.classList.add('active');
                    }
                });

                // Refresh data when switching to dashboard or results page
                if (pageName === 'dashboard') {
                    if (this.usingFlagsmithExperiment) {
                        this.fetchExperimentResults();
                    }
                    this.updateDashboard();
                }
                if (pageName === 'results') {
                    if (this.usingFlagsmithExperiment) {
                        this.fetchExperimentResults();
                    }
                    this.updateResults();
                }
            });
        });
    }

    setupDemoControls() {
        const restartBtn = document.getElementById('restart-demo');
        if (restartBtn) {
            restartBtn.addEventListener('click', () => {
                this.onboardingCompleted = false;
                localStorage.removeItem('onboardlab_completed');
                // Don't reset simulated data on restart - it persists across sessions
                this.renderOnboarding();
            });
        }
    }

    renderOnboarding() {
        const container = document.getElementById('onboarding-container');
        if (!container) return;

        if (this.currentVariant === 'guided') {
            this.renderGuidedOnboarding(container);
        } else {
            this.renderMinimalOnboarding(container);
        }
    }

    renderMinimalOnboarding(container) {
        container.innerHTML = `
            <div class="minimal-onboarding">
                <h2>Welcome to OnboardLab</h2>
                <p>This is the minimal onboarding experience. Get started quickly with just the essentials.</p>
                <button id="complete-onboarding" class="btn btn-primary">Get Started</button>
            </div>
        `;

        document.getElementById('complete-onboarding').addEventListener('click', () => {
            this.completeOnboarding();
        });
    }

    renderGuidedOnboarding(container) {
        const steps = [
            { id: 'profile', text: 'Complete your profile' },
            { id: 'preferences', text: 'Set your preferences' },
            { id: 'tutorial', text: 'Watch the tutorial' },
            { id: 'invite', text: 'Invite team members' }
        ];

        container.innerHTML = `
            <div class="guided-onboarding">
                <div class="guided-header">
                    <h2>Welcome to OnboardLab</h2>
                    <p>Follow these steps to complete your onboarding journey.</p>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" id="progress-fill" style="width: 0%"></div>
                </div>
                <div class="checklist" id="checklist">
                    ${steps.map(step => `
                        <label class="checklist-item" data-step="${step.id}">
                            <input type="checkbox" data-step="${step.id}" />
                            <span class="checklist-text">${step.text}</span>
                        </label>
                    `).join('')}
                </div>
                <button id="complete-onboarding" class="btn btn-primary" disabled>Complete Onboarding</button>
            </div>
        `;

        const checklist = container.querySelectorAll('.checklist-item');
        const completeBtn = document.getElementById('complete-onboarding');
        let completedSteps = 0;

        checklist.forEach(item => {
            const checkbox = item.querySelector('input');
            checkbox.addEventListener('change', () => {
                if (checkbox.checked) {
                    item.classList.add('completed');
                    completedSteps++;
                } else {
                    item.classList.remove('completed');
                    completedSteps--;
                }
                
                const progress = (completedSteps / steps.length) * 100;
                document.getElementById('progress-fill').style.width = progress + '%';
                completeBtn.disabled = completedSteps < steps.length;
            });
        });

        completeBtn.addEventListener('click', () => {
            this.completeOnboarding();
        });
    }

    async completeOnboarding() {
        if (this.onboardingCompleted) {
            console.log('Onboarding already completed, skipping duplicate event');
            return;
        }
        
        this.onboardingCompleted = true;
        localStorage.setItem('onboardlab_completed', 'true');

        // Track conversion event with Flagsmith (only if using real experiment)
        if (this.usingFlagsmithExperiment) {
            try {
                this.flagsmith.trackEvent('onboarding_completed');
                console.log('Conversion event tracked to Flagsmith: onboarding_completed');
                
                // Flush events to ensure they're sent
                await this.flagsmith.flushEvents();
            } catch (error) {
                console.error('Error tracking conversion to Flagsmith:', error);
            }
        } else {
            console.log('Using fallback mode - conversion not tracked to Flagsmith');
        }

        // Show completion message
        const container = document.getElementById('onboarding-container');
        container.innerHTML = `
            <div class="minimal-onboarding">
                <h2>🎉 Onboarding Complete!</h2>
                <p>You've successfully completed the onboarding experience.</p>
                <p><strong>Variant:</strong> ${this.currentVariant}</p>
                <p><strong>Mode:</strong> ${this.usingFlagsmithExperiment ? 'Flagsmith Experimentation' : 'Local Fallback'}</p>
                <button id="restart-demo" class="btn btn-secondary">Try Again</button>
            </div>
        `;

        document.getElementById('restart-demo').addEventListener('click', () => {
            this.onboardingCompleted = false;
            localStorage.removeItem('onboardlab_completed');
            this.renderOnboarding();
        });

        // Update dashboard
        this.updateDashboard();
    }

    loadPersistedData() {
        const saved = localStorage.getItem('onboardlab_simulated_data');
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error('Error loading persisted data:', e);
            }
        }
        return {
            minimal: { participants: 0, conversions: 0 },
            guided: { participants: 0, conversions: 0 }
        };
    }

    persistData() {
        localStorage.setItem('onboardlab_simulated_data', JSON.stringify(this.simulatedData));
    }

    async fetchExperimentResults() {
        try {
            const response = await fetch('http://localhost:3001/api/experiment-results');
            
            if (!response.ok) {
                throw new Error(`Proxy returned ${response.status}: ${response.statusText}`);
            }
            
            const data = await response.json();
            this.flagsmithData = data;
            console.log('Fetched Flagsmith experiment results:', data);
            
        } catch (error) {
            console.error('Error fetching experiment results:', error);
            this.flagsmithData = null;
        }
    }

    updateDashboard() {
        let totalParticipants = 0;
        let totalConversions = 0;
        let minimalParticipants = 0;
        let guidedParticipants = 0;
        let minimalConversions = 0;
        let guidedConversions = 0;

        // Use Flagsmith data if available, otherwise show empty state
        if (this.usingFlagsmithExperiment && this.flagsmithData && this.flagsmithData.results) {
            const payload = this.flagsmithData.results.payload;
            
            // Parse metrics for participant and conversion counts
            if (payload.metrics && payload.metrics.length > 0) {
                const metric = payload.metrics[0];
                if (metric.variants) {
                    // Participants: use variants[variant].n
                    minimalParticipants = metric.variants.minimal ? metric.variants.minimal.n || 0 : 0;
                    guidedParticipants = metric.variants.guided ? metric.variants.guided.n || 0 : 0;
                    
                    // Conversions: use variants[variant].sum
                    minimalConversions = metric.variants.minimal ? metric.variants.minimal.sum || 0 : 0;
                    guidedConversions = metric.variants.guided ? metric.variants.guided.sum || 0 : 0;
                }
            }
            
            totalParticipants = minimalParticipants + guidedParticipants;
            totalConversions = minimalConversions + guidedConversions;
        } else {
            // Show empty state when Flagsmith data is unavailable
            totalParticipants = 0;
            totalConversions = 0;
            minimalParticipants = 0;
            guidedParticipants = 0;
            minimalConversions = 0;
            guidedConversions = 0;
        }

        document.getElementById('total-participants').textContent = totalParticipants;
        document.getElementById('total-conversions').textContent = totalConversions;
        
        const conversionRate = totalParticipants > 0 
            ? ((totalConversions / totalParticipants) * 100).toFixed(1) + '%'
            : '-';
        document.getElementById('overall-conversion-rate').textContent = conversionRate;
        
        const statusText = this.usingFlagsmithExperiment ? 'Running (Flagsmith)' : 'Fallback Mode';
        document.getElementById('experiment-status').textContent = statusText;

        // Update variant distribution
        const minimalPct = totalParticipants > 0
            ? Math.round((minimalParticipants / totalParticipants) * 100)
            : 50;
        const guidedPct = totalParticipants > 0 ? 100 - minimalPct : 50;

        document.getElementById('minimal-bar').style.width = minimalPct + '%';
        document.getElementById('guided-bar').style.width = guidedPct + '%';
        document.getElementById('minimal-percent').textContent = minimalPct + '%';
        document.getElementById('guided-percent').textContent = guidedPct + '%';
    }

    updateResults() {
        let minimalParticipants = 0;
        let guidedParticipants = 0;
        let minimalConversions = 0;
        let guidedConversions = 0;

        // Use Flagsmith data if available, otherwise show empty state
        if (this.usingFlagsmithExperiment && this.flagsmithData && this.flagsmithData.results) {
            const payload = this.flagsmithData.results.payload;
            
            // Parse metrics for participant and conversion counts
            if (payload.metrics && payload.metrics.length > 0) {
                const metric = payload.metrics[0];
                if (metric.variants) {
                    // Participants: use variants[variant].n
                    minimalParticipants = metric.variants.minimal ? metric.variants.minimal.n || 0 : 0;
                    guidedParticipants = metric.variants.guided ? metric.variants.guided.n || 0 : 0;
                    
                    // Conversions: use variants[variant].sum
                    minimalConversions = metric.variants.minimal ? metric.variants.minimal.sum || 0 : 0;
                    guidedConversions = metric.variants.guided ? metric.variants.guided.sum || 0 : 0;
                }
            }
        } else {
            // Show empty state when Flagsmith data is unavailable
            minimalParticipants = 0;
            guidedParticipants = 0;
            minimalConversions = 0;
            guidedConversions = 0;
        }

        // Update tables
        document.getElementById('minimal-participants').textContent = minimalParticipants;
        document.getElementById('guided-participants').textContent = guidedParticipants;
        document.getElementById('minimal-conversions').textContent = minimalConversions;
        document.getElementById('guided-conversions').textContent = guidedConversions;

        // Calculate rates
        const minimalRate = minimalParticipants > 0 
            ? ((minimalConversions / minimalParticipants) * 100).toFixed(1) + '%'
            : '-';
        const guidedRate = guidedParticipants > 0 
            ? ((guidedConversions / guidedParticipants) * 100).toFixed(1) + '%'
            : '-';

        document.getElementById('minimal-rate').textContent = minimalRate;
        document.getElementById('guided-rate').textContent = guidedRate;

        // Update Flagsmith results panel
        this.updateFlagsmithResultsPanel();

        // Calculate differences
        const totalParticipants = minimalParticipants + guidedParticipants;
        document.getElementById('sample-size').textContent = totalParticipants;

        if (minimalParticipants > 0 && guidedParticipants > 0) {
            const minimalConvRate = minimalConversions / minimalParticipants;
            const guidedConvRate = guidedConversions / guidedParticipants;
            // Absolute difference in percentage points (rates are fractions)
            const absDiff = ((guidedConvRate - minimalConvRate) * 100).toFixed(2);
            const relLift = minimalConvRate > 0 
                ? (((guidedConvRate - minimalConvRate) / minimalConvRate) * 100).toFixed(1) + '%'
                : '-';

            document.getElementById('absolute-diff').textContent = absDiff + '%';
            document.getElementById('relative-lift').textContent = relLift;
        }

        // Render simple charts
        this.renderCharts();
    }

    renderCharts() {
        let minimalParticipants = 0;
        let guidedParticipants = 0;
        let minimalConversions = 0;
        let guidedConversions = 0;
        let hasData = false;

        // Use Flagsmith data if available, otherwise show empty state
        if (this.usingFlagsmithExperiment && this.flagsmithData && this.flagsmithData.results) {
            const payload = this.flagsmithData.results.payload;
            
            // Parse metrics for participant and conversion counts
            if (payload.metrics && payload.metrics.length > 0) {
                const metric = payload.metrics[0];
                if (metric.variants) {
                    // Participants: use variants[variant].n
                    minimalParticipants = metric.variants.minimal ? metric.variants.minimal.n || 0 : 0;
                    guidedParticipants = metric.variants.guided ? metric.variants.guided.n || 0 : 0;
                    
                    // Conversions: use variants[variant].sum
                    minimalConversions = metric.variants.minimal ? metric.variants.minimal.sum || 0 : 0;
                    guidedConversions = metric.variants.guided ? metric.variants.guided.sum || 0 : 0;
                    hasData = minimalParticipants > 0 || guidedParticipants > 0;
                }
            }
        }

        // Show "No Flagsmith data yet" if no data available
        if (!hasData) {
            const noDataMessage = '<div class="chart-placeholder">No Flagsmith data yet</div>';
            document.getElementById('participants-chart').innerHTML = noDataMessage;
            document.getElementById('conversions-chart').innerHTML = noDataMessage;
            document.getElementById('rates-chart').innerHTML = noDataMessage;
            return;
        }

        // Simple bar charts using CSS
        const maxVal = Math.max(minimalParticipants, guidedParticipants, 1);
        const minimalHeight = (minimalParticipants / maxVal) * 100;
        const guidedHeight = (guidedParticipants / maxVal) * 100;

        document.getElementById('participants-chart').innerHTML = `
            <div class="simple-bar-chart">
                <div class="bar-group">
                    <div class="bar" style="height: ${minimalHeight}%; background: var(--secondary);"></div>
                    <div class="bar-label">Minimal</div>
                    <div class="bar-value">${minimalParticipants}</div>
                </div>
                <div class="bar-group">
                    <div class="bar" style="height: ${guidedHeight}%; background: var(--primary);"></div>
                    <div class="bar-label">Guided</div>
                    <div class="bar-value">${guidedParticipants}</div>
                </div>
            </div>
        `;

        const maxConv = Math.max(minimalConversions, guidedConversions, 1);
        const minimalConvHeight = (minimalConversions / maxConv) * 100;
        const guidedConvHeight = (guidedConversions / maxConv) * 100;

        document.getElementById('conversions-chart').innerHTML = `
            <div class="simple-bar-chart">
                <div class="bar-group">
                    <div class="bar" style="height: ${minimalConvHeight}%; background: var(--secondary);"></div>
                    <div class="bar-label">Minimal</div>
                    <div class="bar-value">${minimalConversions}</div>
                </div>
                <div class="bar-group">
                    <div class="bar" style="height: ${guidedConvHeight}%; background: var(--primary);"></div>
                    <div class="bar-label">Guided</div>
                    <div class="bar-value">${guidedConversions}</div>
                </div>
            </div>
        `;

        const maxRate = Math.max(
            minimalParticipants > 0 ? minimalConversions / minimalParticipants : 0,
            guidedParticipants > 0 ? guidedConversions / guidedParticipants : 0,
            0.01
        );
        const minimalRateHeight = minimalParticipants > 0 
            ? ((minimalConversions / minimalParticipants) / maxRate) * 100 
            : 0;
        const guidedRateHeight = guidedParticipants > 0 
            ? ((guidedConversions / guidedParticipants) / maxRate) * 100 
            : 0;

        document.getElementById('rates-chart').innerHTML = `
            <div class="simple-bar-chart">
                <div class="bar-group">
                    <div class="bar" style="height: ${minimalRateHeight}%; background: var(--secondary);"></div>
                    <div class="bar-label">Minimal</div>
                    <div class="bar-value">${minimalParticipants > 0 ? ((minimalConversions / minimalParticipants) * 100).toFixed(1) + '%' : '0%'}</div>
                </div>
                <div class="bar-group">
                    <div class="bar" style="height: ${guidedRateHeight}%; background: var(--primary);"></div>
                    <div class="bar-label">Guided</div>
                    <div class="bar-value">${guidedParticipants > 0 ? ((guidedConversions / guidedParticipants) * 100).toFixed(1) + '%' : '0%'}</div>
                </div>
            </div>
        `;
    }

    updateFlagsmithResultsPanel() {
        const panel = document.getElementById('flagsmith-results-panel');
        
        // Check if proxy is available
        if (!this.flagsmithData || !this.flagsmithData.results) {
            panel.innerHTML = '<div class="error">Proxy not running or unable to fetch Flagsmith data</div>';
            return;
        }

        const payload = this.flagsmithData.results.payload;
        const metric = payload.metrics && payload.metrics.length > 0 ? payload.metrics[0] : null;
        
        if (!metric || !metric.variants) {
            panel.innerHTML = '<div class="error">No metric data available</div>';
            return;
        }

        const minimalData = metric.variants.minimal || { n: 0, sum: 0 };
        const guidedData = metric.variants.guided || { n: 0, sum: 0 };
        const minimalInference = metric.inference && metric.inference.minimal || {};
        const guidedInference = metric.inference && metric.inference.guided || {};

        // Check data collection thresholds (50 identities, 5 conversions per variant)
        const minimalReady = minimalData.n >= 50 && minimalData.sum >= 5;
        const guidedReady = guidedData.n >= 50 && guidedData.sum >= 5;
        const isCollecting = !minimalReady || !guidedReady;

        // Parse inference data defensively
        const minimalWinProb = minimalInference.win_probability !== undefined ? minimalInference.win_probability : null;
        const guidedWinProb = guidedInference.win_probability !== undefined ? guidedInference.win_probability : null;
        const minimalCI = minimalInference.credible_interval ? minimalInference.credible_interval : null;
        const guidedCI = guidedInference.credible_interval ? guidedInference.credible_interval : null;

        // Check for sample ratio mismatch
        const srmPValue = payload.srm_p_value;
        const hasMismatch = srmPValue !== null && srmPValue < 0.05;

        // Calculate exposure split
        const totalExposures = minimalData.n + guidedData.n;
        const minimalExposurePct = totalExposures > 0 ? ((minimalData.n / totalExposures) * 100).toFixed(1) : 0;
        const guidedExposurePct = totalExposures > 0 ? ((guidedData.n / totalExposures) * 100).toFixed(1) : 0;

        // Calculate conversion rates
        const minimalRate = minimalData.n > 0 ? minimalData.sum / minimalData.n : 0;
        const guidedRate = guidedData.n > 0 ? guidedData.sum / guidedData.n : 0;

        // Calculate absolute difference (percentage points)
        const absDiff = guidedRate - minimalRate;
        const absDiffPct = (absDiff * 100).toFixed(1);

        // Calculate relative lift
        let relLift = null;
        if (minimalRate > 0) {
            relLift = ((guidedRate - minimalRate) / minimalRate) * 100;
        }

        // Get last refreshed timestamp
        const asOf = this.flagsmithData.results.as_of;
        const lastRefreshed = asOf ? new Date(asOf).toLocaleString() : 'Unknown';

        // Build HTML
        let html = '';

        // Data freshness
        html += '<div class="data-freshness">Last refreshed: ' + lastRefreshed + '</div>';

        // Data collection status
        if (isCollecting) {
            html += '<div class="data-status collecting">⚠️ Collecting data - results not yet conclusive</div>';
        } else {
            html += '<div class="data-status ready">✅ Sufficient data collected</div>';
        }

        // Sample ratio mismatch warning
        if (hasMismatch) {
            html += '<div class="warning-box">⚠️ Sample ratio mismatch detected (SRM p-value: ' + srmPValue.toFixed(4) + '). Do not act on these results.</div>';
        }

        // Variant details table
        html += '<table class="flagsmith-results-table">';
        html += '<thead><tr><th>Metric</th><th>Minimal</th><th>Guided</th></tr></thead>';
        html += '<tbody>';
        html += '<tr><td>Participants</td><td>' + minimalData.n + '</td><td>' + guidedData.n + '</td></tr>';
        html += '<tr><td>Conversions</td><td>' + minimalData.sum + '</td><td>' + guidedData.sum + '</td></tr>';
        html += '<tr><td>Conversion Rate</td><td>' + (minimalData.n > 0 ? (minimalRate * 100).toFixed(1) + '%' : '—') + '</td><td>' + (guidedData.n > 0 ? (guidedRate * 100).toFixed(1) + '%' : '—') + '</td></tr>';
        html += '<tr><td>Win Probability</td><td>' + (minimalWinProb !== null ? (minimalWinProb * 100).toFixed(1) + '%' : '—') + '</td><td>' + (guidedWinProb !== null ? (guidedWinProb * 100).toFixed(1) + '%' : '—') + '</td></tr>';
        html += '<tr><td>95% Credible Interval</td><td>' + (minimalCI ? '[' + minimalCI.map(v => (v * 100).toFixed(1)).join(', ') + ']%' : '—') + '</td><td>' + (guidedCI ? '[' + guidedCI.map(v => (v * 100).toFixed(1)).join(', ') + ']%' : '—') + '</td></tr>';
        html += '</tbody></table>';

        // Exposure split
        html += '<div class="exposure-split">';
        html += '<h4>Exposure Split</h4>';
        html += '<div class="exposure-bar">';
        html += '<div class="exposure-segment minimal" style="width: ' + minimalExposurePct + '%">Minimal: ' + minimalExposurePct + '%</div>';
        html += '<div class="exposure-segment guided" style="width: ' + guidedExposurePct + '%">Guided: ' + guidedExposurePct + '%</div>';
        html += '</div></div>';

        // Effect size section
        html += '<div class="effect-size">';
        html += '<h4>Observed Difference</h4>';
        html += '<div class="effect-metric">';
        html += '<span class="effect-label">Absolute Difference:</span>';
        html += '<span class="effect-value">' + (totalExposures > 0 ? (absDiffPct > 0 ? '+' : '') + absDiffPct + ' percentage points' : '—') + '</span>';
        html += '</div>';
        html += '<div class="effect-metric">';
        html += '<span class="effect-label">Relative Lift:</span>';
        html += '<span class="effect-value">' + (relLift !== null ? (relLift > 0 ? '+' : '') + relLift.toFixed(1) + '%' : '—') + '</span>';
        html += '</div>';
        html += '<p class="effect-note">These are observed differences in the sample, not statistical conclusions.</p>';
        html += '</div>';

        // Plain-English summary
        html += '<div class="results-summary">';
        html += '<h4>Interpretation</h4>';
        
        let summaryText = 'In this sample, ';
        if (guidedRate > minimalRate) {
            summaryText += 'guided onboarding recorded a higher observed completion rate (' + (guidedRate * 100).toFixed(1) + '% vs ' + (minimalRate * 100).toFixed(1) + '%). ';
            summaryText += 'This is descriptive evidence from the collected data, not a confirmed statistical winner. ';
        } else if (minimalRate > guidedRate) {
            summaryText += 'minimal onboarding recorded a higher observed completion rate (' + (minimalRate * 100).toFixed(1) + '% vs ' + (guidedRate * 100).toFixed(1) + '%). ';
            summaryText += 'This is descriptive evidence from the collected data, not a confirmed statistical winner. ';
        } else {
            summaryText += 'both variants recorded the same observed completion rate (' + (guidedRate * 100).toFixed(1) + '%). ';
        }
        
        if (guidedWinProb !== null && minimalWinProb !== null) {
            summaryText += "Flagsmith's Bayesian analysis provides a win probability of " + (guidedWinProb * 100).toFixed(1) + "% for guided. ";
        } else if (isCollecting) {
            summaryText += 'Flagsmith has not yet computed statistical inference (win probability and credible intervals). ';
            summaryText += 'This typically requires sufficient sample size and time for computation. ';
        } else {
            summaryText += 'Flagsmith has not yet computed statistical inference for this experiment. ';
        }
        
        html += '<p>' + summaryText + '</p>';
        html += '</div>';

        panel.innerHTML = html;
    }

    setupSimulator() {
        // Simulator is now a Python script - no client-side simulation
        // The HTML shows instructions for running the Python simulator
    }
}

// Add styles for key modal and charts
const additionalStyles = `
.key-modal {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
}

.key-modal-content {
    background: white;
    padding: 2rem;
    border-radius: 0.75rem;
    max-width: 500px;
    width: 90%;
    box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1);
}

.key-modal-content h2 {
    margin-bottom: 0.5rem;
}

.key-modal-content p {
    color: var(--text-secondary);
    margin-bottom: 1rem;
}

.key-modal-content .hint {
    font-size: 0.875rem;
    background: var(--background);
    padding: 0.75rem;
    border-radius: 0.5rem;
    margin-bottom: 1rem;
}

.key-modal-content input {
    width: 100%;
    padding: 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    margin-bottom: 1rem;
    font-size: 1rem;
}

.simple-bar-chart {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 2rem;
    height: 150px;
    padding: 1rem;
}

.bar-group {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
}

.bar {
    width: 60px;
    border-radius: 0.25rem 0.25rem 0 0;
    transition: height 0.5s ease;
}

.bar-label {
    font-size: 0.875rem;
    color: var(--text-secondary);
}

.bar-value {
    font-weight: 600;
}

.sim-warning {
    color: var(--warning);
    margin: 0.5rem 0;
}

.sim-success {
    color: var(--success);
    font-weight: 600;
    margin: 0.5rem 0;
}

.flagsmith-results-table {
    width: 100%;
    border-collapse: collapse;
    margin: 1rem 0;
}

.flagsmith-results-table th,
.flagsmith-results-table td {
    padding: 0.75rem;
    text-align: left;
    border-bottom: 1px solid var(--border);
}

.flagsmith-results-table th {
    background: var(--background);
    font-weight: 600;
}

.data-status {
    padding: 0.75rem;
    border-radius: 0.5rem;
    margin-bottom: 1rem;
    font-weight: 500;
}

.data-status.collecting {
    background: rgba(245, 158, 11, 0.1);
    color: #b45309;
}

.data-status.ready {
    background: rgba(34, 197, 94, 0.1);
    color: #15803d;
}

.warning-box {
    background: rgba(239, 68, 68, 0.1);
    color: #dc2626;
    padding: 0.75rem;
    border-radius: 0.5rem;
    margin-bottom: 1rem;
}

.exposure-split {
    margin: 1.5rem 0;
}

.exposure-split h4 {
    margin-bottom: 0.5rem;
}

.exposure-bar {
    display: flex;
    height: 30px;
    border-radius: 0.5rem;
    overflow: hidden;
}

.exposure-segment {
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-size: 0.75rem;
    font-weight: 500;
}

.exposure-segment.minimal {
    background: var(--secondary);
}

.exposure-segment.guided {
    background: var(--primary);
}

.results-summary {
    margin-top: 1.5rem;
    padding: 1rem;
    background: var(--background);
    border-radius: 0.5rem;
}

.results-summary h4 {
    margin-bottom: 0.5rem;
}

.results-summary p {
    color: var(--text-secondary);
    line-height: 1.6;
}

.data-freshness {
    font-size: 0.875rem;
    color: var(--text-secondary);
    margin-bottom: 1rem;
}

.effect-size {
    margin: 1.5rem 0;
    padding: 1rem;
    background: var(--background);
    border-radius: 0.5rem;
}

.effect-size h4 {
    margin-bottom: 0.75rem;
}

.effect-metric {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.5rem 0;
    border-bottom: 1px solid var(--border);
}

.effect-metric:last-child {
    border-bottom: none;
}

.effect-label {
    color: var(--text-secondary);
    font-weight: 500;
}

.effect-value {
    font-weight: 600;
    color: var(--text-primary);
}

.effect-note {
    margin-top: 0.75rem;
    font-size: 0.875rem;
    color: var(--text-secondary);
    font-style: italic;
}

.code-block {
    display: block;
    background: var(--background);
    padding: 1rem;
    border-radius: 0.5rem;
    font-family: monospace;
    font-size: 0.875rem;
    margin: 1rem 0;
    overflow-x: auto;
}

.simulator-info {
    background: var(--background);
    padding: 1.5rem;
    border-radius: 0.5rem;
}

.simulator-info h4 {
    margin-bottom: 0.75rem;
}

.simulator-info ul {
    margin: 0.75rem 0;
    padding-left: 1.5rem;
}

.simulator-info li {
    margin-bottom: 0.5rem;
}
`;

const styleSheet = document.createElement('style');
styleSheet.textContent = additionalStyles;
document.head.appendChild(styleSheet);

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new OnboardLab());
} else {
    new OnboardLab();
}
