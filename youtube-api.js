/**
 * YU-History YouTube API and Caching Module
 * Manages YouTube API requests and runs a persistent local cache in IndexedDB.
 */

const YouTubeAPI = {
    // Database configurations
    DB_NAME: "YUHistory_Cache",
    DB_VERSION: 2,
    STORE_NAME: "VideoMetadata",
    db: null,

    // YouTube Video Category ID Mapping
    CATEGORIES: {
        "1": "Film & Animation",
        "2": "Autos & Vehicles",
        "10": "Music",
        "15": "Pets & Animals",
        "17": "Sports",
        "18": "Short Movies",
        "19": "Travel & Events",
        "20": "Gaming",
        "21": "Videoblogging",
        "22": "People & Blogs",
        "23": "Comedy",
        "24": "Entertainment",
        "25": "News & Politics",
        "26": "Howto & Style",
        "27": "Education",
        "28": "Science & Technology",
        "29": "Nonprofits & Activism",
        "30": "Movies",
        "31": "Anime/Animation",
        "32": "Action/Adventure",
        "33": "Classics",
        "34": "Comedy",
        "35": "Documentary",
        "36": "Drama",
        "37": "Family",
        "38": "Foreign",
        "39": "Horror",
        "40": "Sci-Fi/Fantasy",
        "41": "Thriller",
        "42": "Shorts",
        "43": "Shows",
        "44": "Trailers"
    },

    // Initialize IndexedDB connection
    initDb() {
        return new Promise((resolve, reject) => {
            if (this.db) {
                resolve(this.db);
                return;
            }

            const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);

            request.onerror = (event) => {
                console.error("IndexedDB initialization failed:", event.target.error);
                reject(new Error("Could not open local browser cache database."));
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(this.STORE_NAME)) {
                    // Create primary index on YouTube Video ID
                    db.createObjectStore(this.STORE_NAME, { keyPath: "id" });
                }
                if (!db.objectStoreNames.contains("Profiles")) {
                    // Create Profiles object store with 'name' as key
                    db.createObjectStore("Profiles", { keyPath: "name" });
                }
            };
        });
    },

    // Retrieve cached metadata for a list of video IDs
    getCachedVideos(videoIds) {
        return new Promise(async (resolve) => {
            try {
                const db = await this.initDb();
                const transaction = db.transaction(this.STORE_NAME, "readonly");
                const store = transaction.objectStore(this.STORE_NAME);
                
                const results = {};
                let completed = 0;
                
                if (videoIds.length === 0) {
                    resolve(results);
                    return;
                }

                videoIds.forEach(id => {
                    const req = store.get(id);
                    req.onsuccess = (e) => {
                        if (e.target.result) {
                            results[id] = e.target.result;
                        }
                        completed++;
                        if (completed === videoIds.length) {
                            resolve(results);
                        }
                    };
                    req.onerror = () => {
                        completed++;
                        if (completed === videoIds.length) {
                            resolve(results);
                        }
                    };
                });
            } catch (e) {
                console.error("Failed to read from cache:", e);
                resolve({}); // Fallback to empty if DB errors out
            }
        });
    },

    // Store a list of metadata records in a single high-speed transaction
    saveVideosToCache(videoMetadataList) {
        return new Promise(async (resolve) => {
            try {
                const db = await this.initDb();
                const transaction = db.transaction(this.STORE_NAME, "readwrite");
                const store = transaction.objectStore(this.STORE_NAME);
                
                videoMetadataList.forEach(video => {
                    store.put({
                        ...video,
                        lastUpdated: Date.now()
                    });
                });

                transaction.oncomplete = () => resolve(true);
                transaction.onerror = (e) => {
                    console.error("Failed to write batch to IndexedDB:", e.target.error);
                    resolve(false);
                };
            } catch (e) {
                console.error("Cache write error:", e);
                resolve(false);
            }
        });
    },

    // Count all items stored in IndexedDB cache
    countCacheRecords() {
        return new Promise(async (resolve) => {
            try {
                const db = await this.initDb();
                const transaction = db.transaction(this.STORE_NAME, "readonly");
                const store = transaction.objectStore(this.STORE_NAME);
                const req = store.count();
                
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(0);
            } catch (e) {
                resolve(0);
            }
        });
    },

    // Clear all entries inside IndexedDB cache
    clearCache() {
        return new Promise(async (resolve) => {
            try {
                const db = await this.initDb();
                const transaction = db.transaction(this.STORE_NAME, "readwrite");
                const store = transaction.objectStore(this.STORE_NAME);
                const req = store.clear();
                
                req.onsuccess = () => resolve(true);
                req.onerror = () => resolve(false);
            } catch (e) {
                resolve(false);
            }
        });
    },

    // Profiles Local Storage Methods
    saveProfile(name, parsedHistory) {
        return new Promise(async (resolve, reject) => {
            try {
                const db = await this.initDb();
                const transaction = db.transaction("Profiles", "readwrite");
                const store = transaction.objectStore("Profiles");
                
                const record = {
                    name: name,
                    uploadedAt: Date.now(),
                    parsedHistory: parsedHistory
                };
                
                const req = store.put(record);
                req.onsuccess = () => resolve(true);
                req.onerror = (e) => {
                    console.error("Failed to save profile:", e.target.error);
                    reject(e.target.error);
                };
            } catch (e) {
                console.error("Profile save error:", e);
                reject(e);
            }
        });
    },

    getProfile(name) {
        return new Promise(async (resolve, reject) => {
            try {
                const db = await this.initDb();
                const transaction = db.transaction("Profiles", "readonly");
                const store = transaction.objectStore("Profiles");
                const req = store.get(name);
                req.onsuccess = (e) => resolve(e.target.result);
                req.onerror = (e) => reject(e.target.error);
            } catch (e) {
                reject(e);
            }
        });
    },

    getAllProfiles() {
        return new Promise(async (resolve, reject) => {
            try {
                const db = await this.initDb();
                const transaction = db.transaction("Profiles", "readonly");
                const store = transaction.objectStore("Profiles");
                const req = store.getAll();
                req.onsuccess = (e) => resolve(e.target.result || []);
                req.onerror = (e) => reject(e.target.error);
            } catch (e) {
                reject(e);
            }
        });
    },

    deleteProfile(name) {
        return new Promise(async (resolve, reject) => {
            try {
                const db = await this.initDb();
                const transaction = db.transaction("Profiles", "readwrite");
                const store = transaction.objectStore("Profiles");
                const req = store.delete(name);
                req.onsuccess = () => resolve(true);
                req.onerror = (e) => reject(e.target.error);
            } catch (e) {
                reject(e);
            }
        });
    },

    // Convert ISO 8601 duration format (e.g. PT1H33M12S) to raw numerical seconds
    parseISO8601Duration(duration) {
        if (!duration) return 0;
        const matches = duration.match(/P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
        if (!matches) return 0;
        
        const days = parseInt(matches[1]) || 0;
        const hours = parseInt(matches[2]) || 0;
        const minutes = parseInt(matches[3]) || 0;
        const seconds = parseInt(matches[4]) || 0;
        
        return (days * 86400) + (hours * 3600) + (minutes * 60) + seconds;
    },

    /**
     * Batch queries details for up to 50 Video IDs from YouTube API v3
     * @param {string} apiKey - YouTube v3 API key
     * @param {Array<string>} videoIds - Array of up to 50 YouTube video IDs
     * @returns {Promise<Array<object>>} Raw resolved video metadata structures
     */
    async fetchDetailsBatchFromAPI(apiKey, videoIds) {
        if (!videoIds || videoIds.length === 0) return [];
        if (videoIds.length > 50) {
            throw new Error("YouTube API supports a maximum of 50 video IDs per request.");
        }

        const idsParam = videoIds.join(",");
        const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${idsParam}&key=${apiKey}`;

        const response = await fetch(url);
        if (!response.ok) {
            const errBody = await response.json().catch(() => ({}));
            const errMsg = errBody.error?.message || `HTTP ${response.status} Error`;
            throw new Error(`YouTube API request failed: ${errMsg}`);
        }

        const data = await response.json();
        
        if (!data.items) return [];

        return data.items.map(item => {
            const snippet = item.snippet || {};
            const contentDetails = item.contentDetails || {};
            const categoryName = this.CATEGORIES[snippet.categoryId] || "Other / Unknown";

            return {
                id: item.id,
                title: snippet.title || "Unknown Video",
                channelTitle: snippet.channelTitle || "Unknown Channel",
                description: snippet.description || "",
                category: categoryName,
                tags: snippet.tags || [],
                durationSec: this.parseISO8601Duration(contentDetails.duration)
            };
        });
    }
};
