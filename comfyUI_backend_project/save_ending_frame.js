const { spawn } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');
const path = require('path');
const fs = require('fs');

/**
 * Extracts and saves the very last frame of a video to a JPG file.
 * 
 * @param {string} inputPath - Path to the input video file.
 * @param {string} outputPath - Path to save the extracted JPG file.
 * @returns {Promise<void>}
 */
function saveEndingFrame(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(inputPath)) {
            return reject(new Error(`Input file not found: ${inputPath}`));
        }

        // FFmpeg command arguments:
        // -sseof -1 : Seeks to exactly 1 second before the end of the file. 
        //             (This is highly efficient as it doesn't need to read the whole file)
        // -i <in>   : The input video.
        // -update 1 : Continuously overwrites the same output file.
        //             This means it processes the last 1 second, and the very last successfully 
        //             written frame ending up in the file will be the true ending frame!
        // -q:v 2    : Very high quality for the output JPEG.
        // -y        : Automatically overwrite the output file if it exists.
        const args = [
            '-sseof', '-1',
            '-i', inputPath,
            '-update', '1',
            '-q:v', '2',
            '-y',
            outputPath
        ];

        const ffmpegProcess = spawn(ffmpegStatic, args);

        let stderrData = '';
        ffmpegProcess.stderr.on('data', (data) => {
            stderrData += data.toString();
        });

        ffmpegProcess.on('close', (code) => {
            if (code === 0) {
                console.log(`Ending frame successfully saved to: ${outputPath}`);
                resolve();
            } else {
                reject(new Error(`FFmpeg exited with code ${code}\nDetails: ${stderrData}`));
            }
        });

        ffmpegProcess.on('error', (err) => {
            reject(new Error(`Failed to start FFmpeg process: ${err.message}`));
        });
    });
}

// Allow script to be executed directly from the command line:
if (require.main === module) {
    // const args = process.argv.slice(2);
    
    // if (args.length < 2) {
    //     console.log("Usage: node save_ending_frame.js <input_video_path> <output_image_path.jpg>");
    //     console.log("Example: node save_ending_frame.js ./input.mp4 ./output.jpg");
    //     process.exit(1);
    // }

    const inputVideo = './input_2.mp4';
    const outputImage = './output.jpg';

    saveEndingFrame(inputVideo, outputImage)
        .catch(err => {
            console.error("Error generating ending frame:", err.message);
            process.exit(1);
        });
}

module.exports = { saveEndingFrame };
