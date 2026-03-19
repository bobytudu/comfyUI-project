const ffmpegStatic = require('ffmpeg-static');
const path = require('path');
const fs = require('fs');

// Inject ffmpeg-static into the system PATH for the wrapper
process.env.PATH = path.dirname(ffmpegStatic) + path.delimiter + process.env.PATH;

const ffmpeg = require('ffmpeg');

/**
 * Converts a .flac file to .mp3 using ffmpeg npm package
 * @param {string} inputPath - Path to the original .flac file
 * @param {string} outputPath - Path to the resulting .mp3 file
 * @returns {Promise<string>}
 */
function convertFlacToMp3(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(inputPath)) {
            const err = `Input file not found: ${inputPath}`;
            console.error(err);
            return reject(new Error(err));
        }
        
        console.log(`Converting ${path.basename(inputPath)} to .mp3...`);
        try {
            const process = new ffmpeg(inputPath);
            process.then((video) => {
                video.addCommand('-y', ''); // Try to overwrite if exists
                video.setAudioBitRate(320);
                video.addCommand('-map_metadata', '0');
                video.addCommand('-id3v2_version', '3');
                
                video.save(outputPath, (error, file) => {
                    if (!error) {
                        console.log('Conversion completed successfully!\n');
                        resolve(file);
                    } else {
                        console.error('Error during conversion:', error);
                        reject(error);
                    }
                });
            }, (err) => {
                console.error('Error reading input video:', err);
                reject(err);
            });
        } catch (e) {
            console.error('Exception during conversion:', e.code || e.message);
            reject(e);
        }
    });
}

/**
 * Splits an .mp3 file into chunks of a specific duration using ffmpeg npm package with overlaps
 * @param {string} inputPath - Path to the original .mp3 file
 * @param {string} outputDir - Directory where the split chunks should be saved
 * @param {number} segmentTime - Time in seconds for each chunk (default 10)
 * @param {number} overlap - Overlap time in seconds for consecutive chunks (default 1)
 * @returns {Promise<string>}
 */
function splitMp3(inputPath, outputDir, segmentTime = 10, overlap = 1) {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(inputPath)) {
            const err = `Input file not found: ${inputPath}`;
            console.error(err);
            return reject(new Error(err));
        }
        
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const baseName = path.basename(inputPath, path.extname(inputPath));
        console.log(`Splitting ${path.basename(inputPath)} into ${segmentTime}s chunks with ${overlap}s overlap...`);

        try {
            // First pass to get the total duration
            const metadataProcess = new ffmpeg(inputPath);
            metadataProcess.then(async (video) => {
                const duration = video.metadata.duration.seconds;
                if (!duration) {
                    return reject(new Error("Could not determine duration of the audio file."));
                }

                const step = segmentTime - overlap;
                let chunkIndex = 0;

                // Sequentially extract chunks using a loop to implement the overlap logic
                for (let start = 0; start < duration; start += step) {
                    const outputPattern = path.join(outputDir, `${baseName}_part_${String(chunkIndex).padStart(3, '0')}.mp3`);
                    
                    try {
                        console.log(`Extracting chunk ${chunkIndex} (start: ${start}s)...`);
                        const chunkProcess = new ffmpeg(inputPath);
                        const chunkVideo = await chunkProcess;
                        
                        chunkVideo.addCommand('-y', ''); // Overwrite
                        chunkVideo.setVideoStartTime(start);
                        chunkVideo.setVideoDuration(segmentTime);
                        chunkVideo.addCommand('-c', 'copy');
                        
                        await new Promise((res, rej) => {
                            chunkVideo.save(outputPattern, (error, file) => {
                                if (error) rej(error);
                                else res(file);
                            });
                        });
                        
                        chunkIndex++;
                    } catch (err) {
                        console.error(`Error splitting chunk ${chunkIndex}:`, err);
                        return reject(err);
                    }
                }
                
                console.log(`Splitting completed! ${chunkIndex} chunks saved to: ${outputDir}\n`);
                resolve();

            }, (err) => {
                console.error('Error reading input video:', err);
                reject(err);
            });
        } catch (e) {
            console.error('Exception during splitting:', e.code || e.message);
            reject(e);
        }
    });
}

// ==========================================================
// Example Usage
// ==========================================================
async function main() {
    // We use relative paths here because the `ffmpeg` library uses `exec` without quoting paths.
    // Absolute paths like `C:\personal_projects\youtube shorts\...` contain spaces and cause errors.
    const flacFile = 'audio.flac'; // Replace with your .flac file name
    const mp3File = 'output.mp3';  // Intermediate/final .mp3 file name
    const chunksDir = 'output_chunks';

    try {
        // 1. Convert FLAC to MP3
        await convertFlacToMp3(flacFile, mp3File);

        // 2. Split the MP3 into 10-second chunks
        await splitMp3(mp3File, chunksDir, 10);

        // 3. Remove the intermediate output.mp3 file
        if (fs.existsSync(mp3File)) {
            console.log(`Cleaning up intermediate file: ${mp3File}`);
            fs.unlinkSync(mp3File);
        }

        console.log('All processes finished successfully!');
    } catch (error) {
        console.error('Execution failed:', error);
    }
}

main();
