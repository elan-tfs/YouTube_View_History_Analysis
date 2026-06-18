/**
 * YU-History Charting Module
 * Initializes and manages theme-adaptive Chart.js visualization widgets.
 */

const Charts = {
    // Hold active chart instances to allow responsive redrawing
    instances: {
        trend: null,
        channels: null,
        weekly: null,
        hourly: null
    },

    // Convert hex values to rgba strings dynamically
    hexToRgba(hex, alpha) {
        let c;
        if (/^#([A-Fa-f0-9]{3}){1,2}$/.test(hex)) {
            c = hex.substring(1).split('');
            if (c.length === 3) {
                c = [c[0], c[0], c[1], c[1], c[2], c[2]];
            }
            c = '0x' + c.join('');
            return `rgba(${(c >> 16) & 255}, ${(c >> 8) & 255}, ${c & 255}, ${alpha})`;
        }
        return hex; // Fallback if already rgb/rgba or named color
    },

    // Retrieve active theme accent variables dynamically from DOM computed styles
    getThemeColors() {
        const styles = getComputedStyle(document.documentElement);
        const primary = styles.getPropertyValue("--accent-primary").trim() || "#6366f1";
        const secondary = styles.getPropertyValue("--accent-secondary").trim() || "#a855f7";
        return { primary, secondary };
    },

    // Helper to generate a vertical color gradient on a canvas
    createVerticalGradient(ctx, height, colorStart, colorEnd) {
        const gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, colorStart);
        gradient.addColorStop(1, colorEnd);
        return gradient;
    },

    // Helper to generate a horizontal color gradient on a canvas
    createHorizontalGradient(ctx, width, colorStart, colorEnd) {
        const gradient = ctx.createLinearGradient(0, 0, width, 0);
        gradient.addColorStop(0, colorStart);
        gradient.addColorStop(1, colorEnd);
        return gradient;
    },

    // Chart.js Shared Dark Options Styling
    getSharedOptions() {
        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false // We use custom legends or clean structures
                },
                tooltip: {
                    backgroundColor: "rgba(17, 24, 39, 0.95)",
                    titleFont: { family: "'Plus Jakarta Sans', sans-serif", weight: '700', size: 13 },
                    bodyFont: { family: "'Plus Jakarta Sans', sans-serif", size: 12 },
                    borderColor: "rgba(255, 255, 255, 0.12)",
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8,
                    displayColors: false
                }
            },
            scales: {
                x: {
                    grid: {
                        color: "rgba(255, 255, 255, 0.04)",
                        drawBorder: false
                    },
                    ticks: {
                        color: "#9ca3af",
                        font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 }
                    }
                },
                y: {
                    grid: {
                        color: "rgba(255, 255, 255, 0.04)",
                        drawBorder: false
                    },
                    ticks: {
                        color: "#9ca3af",
                        font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 }
                    }
                }
            }
        };
    },

    /**
     * Renders or updates the Weekly/Monthly Viewer Hours Trend Area Chart
     */
    renderTrendChart(canvasId, monthlyStats, avgHoursPerVideo) {
        const ctx = document.getElementById(canvasId).getContext("2d");
        
        // Prepare timeline labels and hours
        const sortedMonths = Object.keys(monthlyStats).sort();
        const labels = sortedMonths.map(month => {
            const [year, m] = month.split('-');
            const date = new Date(year, parseInt(m) - 1, 1);
            return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        });
        const hoursData = sortedMonths.map(month => {
            const count = monthlyStats[month];
            return Math.round((count * avgHoursPerVideo) * 10) / 10;
        });

        // Destroy previous instance if it exists
        if (this.instances.trend) {
            this.instances.trend.destroy();
        }

        const colors = this.getThemeColors();
        const gradientStart = this.hexToRgba(colors.primary, 0.4);
        const gradientEnd = this.hexToRgba(colors.primary, 0.0);
        const gradient = this.createVerticalGradient(ctx, 350, gradientStart, gradientEnd);

        this.instances.trend = new Chart(ctx, {
            type: "line",
            data: {
                labels: labels,
                datasets: [{
                    label: "Viewer Hours",
                    data: hoursData,
                    borderColor: colors.primary,
                    borderWidth: 3,
                    fill: true,
                    backgroundColor: gradient,
                    tension: 0.35,
                    pointBackgroundColor: colors.primary,
                    pointHoverBackgroundColor: "#ffffff",
                    pointHoverRadius: 6,
                    pointRadius: 3
                }]
            },
            options: {
                ...this.getSharedOptions(),
                plugins: {
                    ...this.getSharedOptions().plugins,
                    tooltip: {
                        ...this.getSharedOptions().tooltip,
                        callbacks: {
                            label: (context) => ` ${context.parsed.y.toLocaleString()} Viewer Hours`
                        }
                    }
                }
            }
        });
    },

    /**
     * Renders or updates the Horizontal Bar Chart for Top 10 Channels
     */
    renderChannelsChart(canvasId, topChannels, countMode, avgHoursPerVideo) {
        const ctx = document.getElementById(canvasId).getContext("2d");
        
        // Take top 10 channels
        const channelsSlice = topChannels.slice(0, 10);
        const labels = channelsSlice.map(c => c.name);
        
        let data;
        let tooltipSuffix;
        
        if (countMode === "hours") {
            data = channelsSlice.map(c => {
                const hours = (c.count * avgHoursPerVideo) + (c.durationSec ? (c.durationSec / 3600) : 0);
                return Math.round(hours * 10) / 10;
            });
            tooltipSuffix = " Hours";
        } else {
            data = channelsSlice.map(c => c.count);
            tooltipSuffix = " Videos";
        }

        if (this.instances.channels) {
            this.instances.channels.destroy();
        }

        const colors = this.getThemeColors();
        const gradient = this.createHorizontalGradient(ctx, 500, colors.secondary, colors.primary);

        this.instances.channels = new Chart(ctx, {
            type: "bar",
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: gradient,
                    borderRadius: 6,
                    barThickness: 18
                }]
            },
            options: {
                ...this.getSharedOptions(),
                indexAxis: 'y', // Make it horizontal
                plugins: {
                    ...this.getSharedOptions().plugins,
                    tooltip: {
                        ...this.getSharedOptions().tooltip,
                        callbacks: {
                            label: (context) => ` ${context.parsed.x.toLocaleString()}${tooltipSuffix}`
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { color: "rgba(255, 255, 255, 0.03)" },
                        ticks: { color: "#9ca3af" }
                    },
                    y: {
                        grid: { display: false },
                        ticks: {
                            color: "#f3f4f6",
                            font: { family: "'Plus Jakarta Sans', sans-serif", weight: '600' }
                        }
                    }
                }
            }
        });
    },

    /**
     * Renders or updates the Day of Week Radar Chart
     */
    renderWeeklyChart(canvasId, weeklyViews) {
        const ctx = document.getElementById(canvasId).getContext("2d");
        const labels = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        
        if (this.instances.weekly) {
            this.instances.weekly.destroy();
        }

        const colors = this.getThemeColors();
        const radarFill = this.hexToRgba(colors.primary, 0.12);

        this.instances.weekly = new Chart(ctx, {
            type: "radar",
            data: {
                labels: labels,
                datasets: [{
                    data: weeklyViews,
                    borderColor: colors.primary,
                    borderWidth: 2,
                    backgroundColor: radarFill,
                    pointBackgroundColor: colors.primary,
                    pointBorderColor: "#fff",
                    pointHoverBackgroundColor: "#fff",
                    pointHoverBorderColor: colors.primary
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: this.getSharedOptions().tooltip
                },
                scales: {
                    r: {
                        angleLines: { color: "rgba(255, 255, 255, 0.05)" },
                        grid: { color: "rgba(255, 255, 255, 0.05)" },
                        pointLabels: {
                            color: "#9ca3af",
                            font: { family: "'Plus Jakarta Sans', sans-serif", size: 10, weight: '550' }
                        },
                        ticks: {
                            display: false, // Hide numeric values cluttering radar rings
                            backdropColor: "transparent"
                        }
                    }
                }
            }
        });
    },

    /**
     * Renders or updates the Hourly views Bar Chart
     */
    renderHourlyChart(canvasId, hourlyViews) {
        const ctx = document.getElementById(canvasId).getContext("2d");
        
        // Labels for 24 hours format
        const labels = Array(24).fill(0).map((_, i) => {
            const period = i >= 12 ? 'PM' : 'AM';
            const displayHour = i % 12 === 0 ? 12 : i % 12;
            return `${displayHour} ${period}`;
        });

        if (this.instances.hourly) {
            this.instances.hourly.destroy();
        }

        const colors = this.getThemeColors();
        const gradientStart = this.hexToRgba(colors.primary, 0.7);
        const gradientEnd = this.hexToRgba(colors.primary, 0.05);
        const gradient = this.createVerticalGradient(ctx, 280, gradientStart, gradientEnd);

        this.instances.hourly = new Chart(ctx, {
            type: "bar",
            data: {
                labels: labels,
                datasets: [{
                    data: hourlyViews,
                    backgroundColor: gradient,
                    borderColor: colors.primary,
                    borderWidth: 1.5,
                    borderRadius: 4,
                    hoverBackgroundColor: colors.primary
                }]
            },
            options: {
                ...this.getSharedOptions(),
                plugins: {
                    ...this.getSharedOptions().plugins,
                    tooltip: {
                        ...this.getSharedOptions().tooltip,
                        callbacks: {
                            label: (context) => ` ${context.parsed.y.toLocaleString()} Videos watched`
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: {
                            color: "#9ca3af",
                            maxRotation: 45,
                            minRotation: 45
                        }
                    },
                    y: {
                        grid: { color: "rgba(255, 255, 255, 0.03)" },
                        ticks: { color: "#9ca3af" }
                    }
                }
            }
        });
    },

    /**
     * Overlays monthly watch timelines for Profile A and Profile B
     */
    renderCompareTrendChart(canvasId, monthlyA, monthlyB, avgHoursPerVideoA, avgHoursPerVideoB, labelA, labelB) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        
        const allMonths = [...new Set([...Object.keys(monthlyA), ...Object.keys(monthlyB)])].sort();
        const labels = allMonths.map(month => {
            const [year, m] = month.split('-');
            const date = new Date(year, parseInt(m) - 1, 1);
            return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        });
        
        const dataA = allMonths.map(month => {
            const count = monthlyA[month] || 0;
            return Math.round((count * avgHoursPerVideoA) * 10) / 10;
        });

        const dataB = allMonths.map(month => {
            const count = monthlyB[month] || 0;
            return Math.round((count * avgHoursPerVideoB) * 10) / 10;
        });

        if (this.instances.compareTrend) {
            this.instances.compareTrend.destroy();
        }

        const colors = this.getThemeColors();
        const gradStartA = this.hexToRgba(colors.primary, 0.25);
        const gradEndA = this.hexToRgba(colors.primary, 0.0);
        const gradA = this.createVerticalGradient(ctx, 350, gradStartA, gradEndA);

        const gradStartB = this.hexToRgba(colors.secondary, 0.25);
        const gradEndB = this.hexToRgba(colors.secondary, 0.0);
        const gradB = this.createVerticalGradient(ctx, 350, gradStartB, gradEndB);

        this.instances.compareTrend = new Chart(ctx, {
            type: "line",
            data: {
                labels: labels,
                datasets: [
                    {
                        label: labelA || "Profile A",
                        data: dataA,
                        borderColor: colors.primary,
                        borderWidth: 2.5,
                        fill: true,
                        backgroundColor: gradA,
                        tension: 0.35,
                        pointBackgroundColor: colors.primary,
                        pointHoverBackgroundColor: "#ffffff",
                        pointHoverRadius: 5,
                        pointRadius: 2
                    },
                    {
                        label: labelB || "Profile B",
                        data: dataB,
                        borderColor: colors.secondary,
                        borderWidth: 2.5,
                        fill: true,
                        backgroundColor: gradB,
                        tension: 0.35,
                        pointBackgroundColor: colors.secondary,
                        pointHoverBackgroundColor: "#ffffff",
                        pointHoverRadius: 5,
                        pointRadius: 2
                    }
                ]
            },
            options: {
                ...this.getSharedOptions(),
                plugins: {
                    ...this.getSharedOptions().plugins,
                    legend: {
                        display: true,
                        labels: {
                            color: "#9ca3af",
                            font: { family: "'Plus Jakarta Sans', sans-serif", weight: '600', size: 11 }
                        }
                    },
                    tooltip: {
                        ...this.getSharedOptions().tooltip,
                        displayColors: true,
                        callbacks: {
                            label: (context) => ` ${context.dataset.label}: ${context.parsed.y.toLocaleString()} Hours`
                        }
                    }
                }
            }
        });
    },

    /**
     * Overlays weekly day-of-week radar charts for Profile A and Profile B
     */
    renderCompareWeeklyChart(canvasId, weeklyA, weeklyB, labelA, labelB) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        const labels = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        
        if (this.instances.compareWeekly) {
            this.instances.compareWeekly.destroy();
        }

        const colors = this.getThemeColors();
        const fillA = this.hexToRgba(colors.primary, 0.1);
        const fillB = this.hexToRgba(colors.secondary, 0.1);

        this.instances.compareWeekly = new Chart(ctx, {
            type: "radar",
            data: {
                labels: labels,
                datasets: [
                    {
                        label: labelA || "Profile A",
                        data: weeklyA,
                        borderColor: colors.primary,
                        borderWidth: 2,
                        backgroundColor: fillA,
                        pointBackgroundColor: colors.primary,
                        pointBorderColor: "#fff",
                        pointHoverBackgroundColor: "#fff",
                        pointHoverBorderColor: colors.primary
                    },
                    {
                        label: labelB || "Profile B",
                        data: weeklyB,
                        borderColor: colors.secondary,
                        borderWidth: 2,
                        backgroundColor: fillB,
                        pointBackgroundColor: colors.secondary,
                        pointBorderColor: "#fff",
                        pointHoverBackgroundColor: "#fff",
                        pointHoverBorderColor: colors.secondary
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        labels: {
                            color: "#9ca3af",
                            font: { family: "'Plus Jakarta Sans', sans-serif", weight: '600', size: 10 }
                        }
                    },
                    tooltip: {
                        ...this.getSharedOptions().tooltip,
                        displayColors: true
                    }
                },
                scales: {
                    r: {
                        angleLines: { color: "rgba(255, 255, 255, 0.05)" },
                        grid: { color: "rgba(255, 255, 255, 0.05)" },
                        pointLabels: {
                            color: "#9ca3af",
                            font: { family: "'Plus Jakarta Sans', sans-serif", size: 10, weight: '550' }
                        },
                        ticks: {
                            display: false,
                            backdropColor: "transparent"
                        }
                    }
                }
            }
        });
    },

    /**
     * Overlays hourly watch lines for Profile A and Profile B
     */
    renderCompareHourlyChart(canvasId, hourlyA, hourlyB, labelA, labelB) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        const labels = Array(24).fill(0).map((_, i) => {
            const period = i >= 12 ? 'PM' : 'AM';
            const displayHour = i % 12 === 0 ? 12 : i % 12;
            return `${displayHour} ${period}`;
        });

        if (this.instances.compareHourly) {
            this.instances.compareHourly.destroy();
        }

        const colors = this.getThemeColors();
        const gradA = this.createVerticalGradient(ctx, 280, this.hexToRgba(colors.primary, 0.15), this.hexToRgba(colors.primary, 0.0));
        const gradB = this.createVerticalGradient(ctx, 280, this.hexToRgba(colors.secondary, 0.15), this.hexToRgba(colors.secondary, 0.0));

        this.instances.compareHourly = new Chart(ctx, {
            type: "line",
            data: {
                labels: labels,
                datasets: [
                    {
                        label: labelA || "Profile A",
                        data: hourlyA,
                        borderColor: colors.primary,
                        borderWidth: 2.5,
                        backgroundColor: gradA,
                        fill: true,
                        tension: 0.35,
                        pointBackgroundColor: colors.primary,
                        pointHoverBackgroundColor: "#ffffff",
                        pointHoverRadius: 5,
                        pointRadius: 2
                    },
                    {
                        label: labelB || "Profile B",
                        data: hourlyB,
                        borderColor: colors.secondary,
                        borderWidth: 2.5,
                        backgroundColor: gradB,
                        fill: true,
                        tension: 0.35,
                        pointBackgroundColor: colors.secondary,
                        pointHoverBackgroundColor: "#ffffff",
                        pointHoverRadius: 5,
                        pointRadius: 2
                    }
                ]
            },
            options: {
                ...this.getSharedOptions(),
                plugins: {
                    ...this.getSharedOptions().plugins,
                    legend: {
                        display: true,
                        labels: {
                            color: "#9ca3af",
                            font: { family: "'Plus Jakarta Sans', sans-serif", weight: '600', size: 10 }
                        }
                    },
                    tooltip: {
                        ...this.getSharedOptions().tooltip,
                        displayColors: true,
                        callbacks: {
                            label: (context) => ` ${context.dataset.label}: ${context.parsed.y.toLocaleString()} Videos`
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: {
                            color: "#9ca3af",
                            maxRotation: 45,
                            minRotation: 45
                        }
                    },
                    y: {
                        grid: { color: "rgba(255, 255, 255, 0.03)" },
                        ticks: { color: "#9ca3af" }
                    }
                }
            }
        });
    }
};
