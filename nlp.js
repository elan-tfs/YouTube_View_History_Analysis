/**
 * PulseTube Natural Language Processing (NLP) Module
 * Handles browser-side tokenization, stopword cleaning, and weighted topic density calculations.
 */

const NLP = {
    // Custom Set containing typical grammatical and YouTube-specific metadata stopwords
    STOP_WORDS: new Set([
        // Articles, Prepositions, Conjunctions
        "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", "arent", "as", "at", 
        "be", "because", "been", "before", "being", "below", "between", "both", "but", "by", 
        "can", "cant", "cannot", "could", "couldnt", 
        "did", "didnt", "do", "does", "doesnt", "doing", "dont", "down", "during", 
        "each", "few", "for", "from", "further", 
        "had", "hadnt", "has", "hasnt", "have", "havent", "having", "he", "hed", "hell", "hes", "her", "here", "heres", 
        "hers", "herself", "him", "himself", "his", "how", "hows", 
        "i", "id", "ill", "im", "ive", "if", "in", "into", "is", "isnt", "it", "its", "itself", 
        "lets", "me", "more", "most", "mustnt", "my", "myself", 
        "no", "nor", "not", "of", "off", "on", "once", "only", "or", "other", "ought", "our", "ours", "ourselves", "out", "over", "own", 
        "same", "shant", "she", "shed", "shell", "shes", "should", "shouldnt", "so", "some", "such", 
        "than", "that", "thats", "the", "their", "theirs", "them", "themselves", "then", "there", "theres", "these", "they", 
        "theyd", "theyll", "theyre", "theyve", "this", "those", "through", "to", "too", "under", "until", "up", "very", 
        "was", "wasnt", "we", "wed", "well", "were", "weve", "werent", "what", "whats", "when", "whens", "where", "wheres", 
        "which", "while", "who", "whos", "whom", "why", "whys", "with", "wont", "would", "wouldnt", 
        "you", "youd", "youll", "youre", "youve", "your", "yours", "yourself", "yourselves",
        
        // YouTube Metadata & Media Noise Words
        "video", "youtube", "official", "music", "lyric", "lyrics", "cover", "teaser", "trailer", "episode", "season", 
        "part", "vlog", "review", "tutorial", "how", "to", "live", "stream", "show", "full", "hd", "4k", "vs", "new", 
        "best", "top", "free", "diy", "first", "watch", "react", "reaction", "gaming", "play", "gameplay", "letsplay",
        "highlights", "clip", "clips", "intro", "outro", "outro", "subscribe", "channel", "vlogger", "podcast"
    ]),

    /**
     * Extracts and weights topic keywords from video titles and fetched API metadata
     * @param {Array<object>} videosList - Clean parsed watch history video array
     * @param {object} cachedDetailsMap - Keyed database video metadata records
     * @returns {Array<object>} Ranked and scored keywords
     */
    extractKeywords(videosList, cachedDetailsMap = {}) {
        const keywordScores = {};

        // To make processing fast for huge lists, we limit NLP tokenization of description to high-frequency items
        // or process just video titles for all and rich tags for items in cache
        videosList.forEach(video => {
            let titleText = video.title || "";
            
            // Tokenize raw Takeout video title
            this.tokenizeAndScore(titleText, 1.0, keywordScores);

            // Add rich descriptors from YouTube Data API if they exist in cache
            const enriched = cachedDetailsMap[video.id];
            if (enriched) {
                // Enriching from actual API title (often cleaner/more updated)
                if (enriched.title && enriched.title !== video.title) {
                    this.tokenizeAndScore(enriched.title, 1.0, keywordScores);
                }
                
                // YouTube API Tags (excellent topic indicators - given higher weight!)
                if (enriched.tags && Array.isArray(enriched.tags)) {
                    enriched.tags.forEach(tag => {
                        // Tags can contain phrases, tokenize them too
                        this.tokenizeAndScore(tag, 1.5, keywordScores);
                    });
                }

                // YouTube API Description (given a low weight x0.1 to avoid spam/noise)
                if (enriched.description) {
                    // Parse only the first 250 characters of description to prevent bloat
                    const descExcerpt = enriched.description.substring(0, 250);
                    this.tokenizeAndScore(descExcerpt, 0.1, keywordScores);
                }
            }
        });

        // Convert the tally object into a sorted array of word entries
        const rankedKeywords = Object.entries(keywordScores)
            .map(([word, score]) => ({
                word: word,
                score: Math.round(score)
            }))
            .filter(item => item.score > 2) // Filters out extremely low-score fringe keywords
            .sort((a, b) => b.score - a.score);

        return rankedKeywords;
    },

    /**
     * Tokenizes a text block, filters out punctuation/stopwords, and applies scores
     * @param {string} text - Segment of text
     * @param {number} weight - Relative score multiplier
     * @param {object} tallyMap - Cumulative tally storage
     */
    tokenizeAndScore(text, weight, tallyMap) {
        if (!text) return;

        // Clean up punctuation, emojis, and brackets. Keep alphanumeric, hyphens, and hashes.
        const cleanText = text
            .toLowerCase()
            .replace(/[^\w\s\-\#]/g, ' ') // Keep # for things like #shorts or C#
            .replace(/\s+/g, ' ');

        const words = cleanText.split(' ');

        words.forEach(word => {
            // Trim hyphens or underscores at ends
            const cleanWord = word.replace(/^[-_]+|[-_]+$/g, '').trim();

            // Word rules: > 2 characters, is not a pure number, and is not in the stopword list
            if (cleanWord.length > 2 && isNaN(cleanWord) && !this.STOP_WORDS.has(cleanWord)) {
                tallyMap[cleanWord] = (tallyMap[cleanWord] || 0) + weight;
            }
        });
    },

    /**
     * Extracts categorical distributions from metadata-cached videos
     * @param {Array<object>} videosList - Parsed watch list
     * @param {object} cachedDetailsMap - Keyed database video metadata records
     * @returns {object} Aggregated counts and resolved details tally
     */
    extractCategories(videosList, cachedDetailsMap) {
        const categoryCounts = {};
        let totalResolved = 0;

        videosList.forEach(video => {
            const enriched = cachedDetailsMap[video.id];
            if (enriched && enriched.category) {
                categoryCounts[enriched.category] = (categoryCounts[enriched.category] || 0) + 1;
                totalResolved++;
            }
        });

        const sortedCategories = Object.entries(categoryCounts)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count);

        return {
            distribution: sortedCategories,
            totalResolved: totalResolved
        };
    }
};
