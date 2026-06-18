/**
 * PulseTube Parser Module
 * Handles loading, ad-filtering, and aggregation of Google Takeout watch history logs.
 */

const Parser = {
    // Advertisement indicators helper
    isAdvertisement(item) {
        // 1. Direct Google Ads detail tag
        if (item.details && item.details.some(d => d.name === "From Google Ads")) {
            return true;
        }
        // 2. Title indicators (Ads are often "Visited <website>" or "Watched an ad")
        if (item.title) {
            if (item.title.startsWith("Visited ")) return true;
            if (item.title.includes("Watched an ad")) return true;
        }
        // 3. Structural checks: Missing video URLs, or URLs that don't match typical watch paths
        if (!item.titleUrl || !item.titleUrl.includes("watch?v=")) {
            return true;
        }
        // 4. Missing channel information is highly typical of ads or broken promo elements
        if (!item.subtitles || item.subtitles.length === 0) {
            return true;
        }
        return false;
    },

    // Extract YouTube Video ID from URL
    extractVideoId(url) {
        if (!url) return null;
        try {
            const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
            const match = url.match(regExp);
            return (match && match[2].length === 11) ? match[2] : null;
        } catch (e) {
            return null;
        }
    },

    // Clean video title (removes the "Watched " prefix added by Takeout)
    cleanTitle(title) {
        if (!title) return "Unknown Title";
        if (title.startsWith("Watched ")) {
            return title.substring(8);
        }
        return title;
    },

    /**
     * Parses the raw JSON string in chunks/batches to keep the browser thread responsive
     * @param {string} rawJsonString - The raw file content
     * @param {boolean} avoidAds - Whether to filter out advertisement entries
     * @param {function} onProgress - Progress reporting callback (progressPercent, statusText)
     * @returns {Promise<object>} Parsed and aggregated view history dataset
     */
    parseHistoryAsync(rawJsonString, avoidAds, onProgress) {
        return new Promise((resolve, reject) => {
            onProgress(5, "Initializing JSON parse...");
            
            setTimeout(() => {
                let rawData;
                try {
                    rawData = JSON.parse(rawJsonString);
                } catch (error) {
                    reject(new Error("Invalid JSON format. Please ensure you uploaded a valid watch-history.json file."));
                    return;
                }

                if (!Array.isArray(rawData)) {
                    reject(new Error("Invalid Takeout structure. Expected an array of watch elements."));
                    return;
                }

                const totalItems = rawData.length;
                onProgress(20, `Successfully loaded ${totalItems.toLocaleString()} records. Aggregating...`);

                // Setup aggregate structures
                const parsedVideos = [];
                const parsedAds = [];
                
                const channelMap = {}; // name -> { count, url, id, duration }
                const hourlyViews = Array(24).fill(0);
                const weeklyViews = Array(7).fill(0); // 0 = Sun, 6 = Sat
                const dailyViews = {}; // YYYY-MM-DD -> count
                const monthlyViews = {}; // YYYY-MM -> count
                const dailyWatchTime = {}; // YYYY-MM-DD -> minutes (estimated or actual)

                // Chunk configuration for async loop
                const chunkSize = 15000;
                let currentIndex = 0;

                function processChunk() {
                    const limit = Math.min(currentIndex + chunkSize, totalItems);
                    
                    for (let i = currentIndex; i < limit; i++) {
                        const item = rawData[i];
                        
                        const isAd = Parser.isAdvertisement(item);
                        if (isAd) {
                            parsedAds.push(item);
                            if (avoidAds) continue; // Skip further processing if avoiding ads
                        }

                        // Extract basic video features
                        const videoId = Parser.extractVideoId(item.titleUrl);
                        const rawTitle = Parser.cleanTitle(item.title);
                        
                        // Grab channel info
                        let channelName = "Unknown Channel";
                        let channelUrl = "";
                        if (item.subtitles && item.subtitles[0]) {
                            channelName = item.subtitles[0].name || "Unknown Channel";
                            channelUrl = item.subtitles[0].url || "";
                        }

                        // Grab watch time
                        if (!item.time) continue;
                        const watchDate = new Date(item.time);
                        if (isNaN(watchDate.getTime())) continue; // Skip invalid dates

                        // Format dates for keys
                        const dateStr = watchDate.toISOString().split('T')[0]; // YYYY-MM-DD
                        const monthStr = dateStr.substring(0, 7); // YYYY-MM
                        const hour = watchDate.getHours();
                        const dayOfWeek = watchDate.getDay();

                        const parsedItem = {
                            id: videoId,
                            title: rawTitle,
                            channel: channelName,
                            channelUrl: channelUrl,
                            timestamp: watchDate,
                            dateString: dateStr,
                            monthString: monthStr,
                            hour: hour,
                            dayOfWeek: dayOfWeek,
                            isAd: isAd
                        };

                        parsedVideos.push(parsedItem);

                        // 1. Channel Aggregations
                        if (!channelMap[channelName]) {
                            channelMap[channelName] = {
                                name: channelName,
                                url: channelUrl,
                                count: 0,
                                durationSec: 0
                            };
                        }
                        channelMap[channelName].count++;

                        // 2. Temporal Aggregations
                        hourlyViews[hour]++;
                        weeklyViews[dayOfWeek]++;
                        
                        dailyViews[dateStr] = (dailyViews[dateStr] || 0) + 1;
                        monthlyViews[monthStr] = (monthlyViews[monthStr] || 0) + 1;
                    }

                    currentIndex = limit;
                    
                    if (currentIndex < totalItems) {
                        const percent = 20 + Math.floor((currentIndex / totalItems) * 70);
                        onProgress(percent, `Processing records (${currentIndex.toLocaleString()} / ${totalItems.toLocaleString()})...`);
                        // Yield thread to keep UI interactive
                        setTimeout(processChunk, 1);
                    } else {
                        onProgress(95, "Finalizing statistical indices...");
                        
                        // Sort channels by view count
                        const channelsSorted = Object.values(channelMap)
                            .sort((a, b) => b.count - a.count);

                        // Gather active watch dates
                        const activeDates = Object.keys(dailyViews).sort();
                        
                        // Post-process to calculate session gaps (Continuous Session Spacing)
                        // Sort chronologically (oldest first) to find gap to next video watch
                        parsedVideos.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

                        for (let i = 0; i < parsedVideos.length - 1; i++) {
                            const currentVideo = parsedVideos[i];
                            const nextVideo = parsedVideos[i + 1];
                            const gapSec = Math.floor((nextVideo.timestamp.getTime() - currentVideo.timestamp.getTime()) / 1000);
                            
                            // A gap of less than 0 is invalid (clock shifts), a gap of > 4 hours represents a break in session
                            if (gapSec > 0 && gapSec < 4 * 3600) {
                                currentVideo.sessionGap = gapSec;
                            } else {
                                currentVideo.sessionGap = null; // Took a break
                            }
                        }
                        if (parsedVideos.length > 0) {
                            parsedVideos[parsedVideos.length - 1].sessionGap = null;
                        }
                        
                        const statistics = {
                            totalRecordsParsed: totalItems,
                            totalVideosCount: parsedVideos.length,
                            totalAdsCount: parsedAds.length,
                            videos: parsedVideos,
                            channels: channelsSorted,
                            hourlyViews: hourlyViews,
                            weeklyViews: weeklyViews,
                            dailyViews: dailyViews,
                            monthlyViews: monthlyViews,
                            activeDates: activeDates,
                            activeDaysCount: activeDates.length
                        };

                        onProgress(100, "Analysis complete!");
                        resolve(statistics);
                    }
                }

                // Fire the parsing loop
                processChunk();
            }, 50);
        });
    }
};
