const useragent = require('useragent');

/**
 * Parse user agent string to extract browser and OS information
 */
function parseUserAgent(userAgentString) {
  if (!userAgentString) {
    return {
      browser: 'Unknown',
      os: 'Unknown',
    };
  }

  const agent = useragent.parse(userAgentString);
  
  return {
    browser: agent.family || 'Unknown',
    os: agent.os.family || 'Unknown',
    device: agent.device.family || 'Unknown',
  };
}

module.exports = {
  parseUserAgent,
};

