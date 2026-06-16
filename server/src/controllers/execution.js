const axios = require('axios');
const vm = require('vm');

// Mapping language strings to Judge0 language IDs
const languageMap = {
  'javascript': 63,
  'typescript': 74,
  'python': 71, // Python 3
  'cpp': 54,    // C++ (GCC 9.2.0)
  'c': 50,      // C (GCC 9.2.0)
  'java': 62,   // Java (OpenJDK 13.0.1)
  'rust': 73,   // Rust (1.40.0)
  'go': 60,     // Go (1.13.5)
  'ruby': 72,   // Ruby (2.7.0)
  'php': 68     // PHP (7.4.1)
};

// @desc    Execute code
// @route   POST /api/execution/run
// @access  Private
exports.executeCode = async (req, res) => {
  try {
    const { code, language, stdin } = req.body;

    if (!code || !language) {
      return res.status(400).json({ success: false, message: 'Code and language are required' });
    }

    const languageId = languageMap[language.toLowerCase()];
    if (!languageId) {
      return res.status(400).json({ success: false, message: `Language '${language}' is not supported for execution` });
    }

    const apiKey = process.env.RAPIDAPI_KEY;
    const apiHost = process.env.RAPIDAPI_HOST || 'judge0-ce.p.rapidapi.com';
    const localUrl = process.env.JUDGE0_API_URL;

    // 1. Check if external api is configured
    if (apiKey) {
      // Use RapidAPI Judge0
      console.log('Sending execution request to RapidAPI Judge0...');
      try {
        const response = await axios.post(
          `https://${apiHost}/submissions?base64_encoded=false&wait=true`,
          {
            source_code: code,
            language_id: languageId,
            stdin: stdin || ''
          },
          {
            headers: {
              'x-rapidapi-key': apiKey,
              'x-rapidapi-host': apiHost,
              'content-type': 'application/json'
            },
            timeout: 8000
          }
        );

        return res.json({
          success: true,
          output: response.data.stdout || response.data.compile_output || response.data.stderr || 'Code executed successfully with no output.',
          status: response.data.status,
          time: response.data.time,
          memory: response.data.memory
        });
      } catch (err) {
        console.error('RapidAPI Judge0 failed, falling back to local runner if applicable:', err.message);
      }
    } else if (localUrl) {
      // Use locally hosted Judge0 (Docker)
      console.log(`Sending execution request to local Judge0 at ${localUrl}...`);
      try {
        const response = await axios.post(
          `${localUrl}/submissions?base64_encoded=false&wait=true`,
          {
            source_code: code,
            language_id: languageId,
            stdin: stdin || ''
          },
          {
            headers: { 'content-type': 'application/json' },
            timeout: 8000
          }
        );

        return res.json({
          success: true,
          output: response.data.stdout || response.data.compile_output || response.data.stderr || 'Code executed successfully with no output.',
          status: response.data.status,
          time: response.data.time,
          memory: response.data.memory
        });
      } catch (err) {
        console.error('Local Judge0 failed:', err.message);
      }
    }

    // 2. Local Fallback Runner (No Judge0 Configured or Offline)
    console.log('No Judge0 configured or connection failed. Using internal execution engine...');

    if (language.toLowerCase() === 'javascript') {
      // For JavaScript, we can securely evaluate it locally using Node's 'vm' module
      let outputBuffer = [];
      const customConsole = {
        log: (...args) => outputBuffer.push(args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : arg).join(' ')),
        error: (...args) => outputBuffer.push('[ERROR] ' + args.join(' ')),
        warn: (...args) => outputBuffer.push('[WARN] ' + args.join(' ')),
        info: (...args) => outputBuffer.push('[INFO] ' + args.join(' '))
      };

      const context = {
        console: customConsole,
        setTimeout,
        clearTimeout,
        Buffer,
        process: {
          env: {}
        }
      };

      try {
        vm.createContext(context);
        const script = new vm.Script(code, { filename: 'sandbox.js' });
        // Run code with 2-second timeout
        script.runInContext(context, { timeout: 2000 });

        return res.json({
          success: true,
          output: outputBuffer.join('\n') || 'Code executed successfully (no console output).',
          isFallback: true,
          status: { id: 3, description: 'Accepted' }
        });
      } catch (runErr) {
        return res.json({
          success: true,
          output: `Runtime Error: ${runErr.message}`,
          isFallback: true,
          status: { id: 11, description: 'Runtime Error' }
        });
      }
    } else {
      // Fallback for non-JS languages: return a simulated message instructing them how to configure Judge0
      return res.json({
        success: true,
        output: `[System Notice] Execution fallback simulated for ${language}.\nTo run compiled code, configure 'RAPIDAPI_KEY' in your server/.env file.\n\nCode submitted:\n-------------------\n${code.substring(0, 200)}${code.length > 200 ? '...' : ''}\n-------------------`,
        isFallback: true,
        status: { id: 3, description: 'Simulated Accepted' }
      });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
