/**
 * PulseTube Mock Data Generator
 * Generates a realistic watch-history.json file for local sandbox testing.
 */

const fs = require('fs');
const path = require('path');

const channels = [
    { name: "Fireship", url: "https://www.youtube.com/channel/UCsBjURrdUwVYgBcRl7qMabw", titles: ["React in 100 Seconds", "JavaScript Weird Parts", "Svelte vs React in 2026", "Next.js 16 is Insane", "Python for Speed", "Web Dev Roadmap", "Why C is still king", "Rust in 100 seconds"] },
    { name: "Veritasium", url: "https://www.youtube.com/channel/UCHnyfMqiRRG1u-2MsSQLbXA", titles: ["The Science of Thinking", "The Riddle of Light", "Why Glass is Transparent", "Math's Fundamental Flaw", "The Infinite Hotel Paradox", "The Illusion of Time"] },
    { name: "Marques Brownlee", url: "https://www.youtube.com/channel/UCBJycsmduvYELgTekeUtwOP", titles: ["iPhone 17 Pro Review", "State of Smartwatches 2026", "My Everyday Tech Setup", "The Ultimate Folding Phone", "Apple Vision Pro 2: Two Years Later", "The Gadget Awards"] },
    { name: "3Blue1Brown", url: "https://www.youtube.com/channel/UCYO_jab_esuFRV4b17AJtAw", titles: ["Essence of Linear Algebra", "Neural Networks explained visually", "Fourier Series animations", "The Basel Problem Solution", "Calculus Chapter 1", "Why Pi is in everything"] },
    { name: "TED-Ed", url: "https://www.youtube.com/channel/UCsooa4yRKGN_zEE8iknghZA", titles: ["How memories are formed", "The myth of Pandora's Box", "Could we survive a rogue planet?", "A day in the life of a Roman gladiator", "The science of stage fright"] },
    { name: "Lofi Girl", url: "https://www.youtube.com/channel/UCSJ4gkVC6NrvII8umztf0Ow", titles: ["Lofi Hip Hop Radio - Beats to Relax/Study", "Late Night Vibes - Chill Lofi Beats", "Morning Coffee Lofi Jam", "Peaceful Lofi Beats for Coding"] },
    { name: "Linus Tech Tips", url: "https://www.youtube.com/channel/UCXuqSBlHAE6Xw-yeJA0Tunw", titles: ["We built a custom watercooled server", "Is this $100 gaming PC worth it?", "Desk Setup Makeover!", "The ultimate home server build", "Why does tech keep getting more expensive?"] }
];

const adTitles = [
    "Visited Squarespace.com - Build your website today",
    "Visited Brilliant.org - Active learning in STEM",
    "Visited Surfshark VPN - Encrypt your online traffic"
];

function generateData() {
    const list = [];
    const now = new Date();
    
    // Generate 600 history entries spanning the last 150 days
    for (let i = 0; i < 600; i++) {
        // Distribute timestamps back in time
        const itemDate = new Date(now);
        const daysAgo = Math.floor(Math.random() * 150);
        
        // Push watches heavily into standard viewing times: 8-9 AM, 12-1 PM, 6-10 PM
        let hour = 18 + Math.floor(Math.random() * 5); // Default to evenings: 6 PM - 11 PM
        const rVal = Math.random();
        if (rVal < 0.2) {
            hour = 8 + Math.floor(Math.random() * 2); // 8 AM - 10 AM
        } else if (rVal < 0.4) {
            hour = 12 + Math.floor(Math.random() * 2); // 12 PM - 2 PM
        } else if (rVal < 0.5) {
            hour = 1 + Math.floor(Math.random() * 7); // Late night / morning rest
        }
        
        const minutes = Math.floor(Math.random() * 60);
        const seconds = Math.floor(Math.random() * 60);
        
        itemDate.setDate(itemDate.getDate() - daysAgo);
        itemDate.setHours(hour, minutes, seconds);

        // Determine if it's an advertisement (approx 12% probability)
        const isAd = Math.random() < 0.12;

        if (isAd) {
            const adTitle = adTitles[Math.floor(Math.random() * adTitles.length)];
            list.push({
                header: "YouTube",
                title: adTitle,
                titleUrl: "https://www.googleadservices.com/pagead/aclk?sa=L&ai=...",
                time: itemDate.toISOString(),
                products: ["YouTube"],
                details: [{ name: "From Google Ads" }]
            });
        } else {
            // Normal video watched
            const channel = channels[Math.floor(Math.random() * channels.length)];
            const videoTitle = channel.titles[Math.floor(Math.random() * channel.titles.length)];
            
            // Fake YouTube watch link
            const videoId = Math.random().toString(36).substring(2, 13).toUpperCase();
            
            list.push({
                header: "YouTube",
                title: `Watched ${videoTitle}`,
                titleUrl: `https://www.youtube.com/watch?v=${videoId}`,
                subtitles: [{
                    name: channel.name,
                    url: channel.url
                }],
                time: itemDate.toISOString(),
                products: ["YouTube"]
            });
        }
    }

    // Write file to current directory
    const filePath = path.join(__dirname, 'mock-history.json');
    fs.writeFileSync(filePath, JSON.stringify(list, null, 2), 'utf-8');
    console.log(`Successfully generated 600 watch history entries at ${filePath}`);
}

generateData();
