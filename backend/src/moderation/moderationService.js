const axios = require('axios');
const config = require('../config/config');

class ModerationService {
  constructor() {
    this.hfToken = config.hfToken;
    this.toxicityModelUrl = 'https://api-inference.huggingface.co/models/unitary/toxic-bert';
  }

  async analyzeText(text) {
    try {
      console.log('🔍 Analyzing text for toxicity...');

      // Call HuggingFace Toxicity Model
      const response = await axios.post(
        this.toxicityModelUrl,
        { inputs: text },
        {
          headers: {
            'Authorization': `Bearer ${this.hfToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      // Parse HuggingFace response
      const results = response.data[0];
      
      // Map to our categories
      const scores = {
        toxicity: 0,
        harassment: 0,
        profanity: 0,
        hate_speech: 0
      };

      const categories = [];

      results.forEach(result => {
        const label = result.label.toLowerCase();
        const score = result.score;

        if (label.includes('toxic')) {
          scores.toxicity = Math.max(scores.toxicity, score);
        }
        if (label.includes('obscene') || label.includes('insult')) {
          scores.profanity = Math.max(scores.profanity, score);
        }
        if (label.includes('threat') || label.includes('identity_hate')) {
          scores.harassment = Math.max(scores.harassment, score);
        }
        if (label.includes('identity_hate') || label.includes('hate')) {
          scores.hate_speech = Math.max(scores.hate_speech, score);
        }
      });

      // Add simple spam detection
      scores.spam = this.detectSpam(text);

      // Determine if flagged
      const isFlagged = 
        scores.toxicity > config.moderationThresholds.toxicity ||
        scores.harassment > config.moderationThresholds.harassment ||
        scores.profanity > config.moderationThresholds.profanity ||
        scores.spam > config.moderationThresholds.spam;

      // Build categories array
      if (scores.toxicity > config.moderationThresholds.toxicity) {
        categories.push('toxicity');
      }
      if (scores.harassment > config.moderationThresholds.harassment) {
        categories.push('harassment');
      }
      if (scores.profanity > config.moderationThresholds.profanity) {
        categories.push('profanity');
      }
      if (scores.spam > config.moderationThresholds.spam) {
        categories.push('spam');
      }
      if (scores.hate_speech > 0.7) {
        categories.push('hate_speech');
      }

      // Calculate severity
      const maxScore = Math.max(...Object.values(scores));
      const severity = this.calculateSeverity(maxScore);

      console.log(`✅ Analysis complete - Flagged: ${isFlagged}, Severity: ${severity}`);

      return {
        isFlagged,
        categories,
        scores,
        severity
      };

    } catch (error) {
      console.error('❌ Error in text analysis:', error.message);
      
      // Fallback to basic keyword detection if API fails
      return this.basicModeration(text);
    }
  }

  detectSpam(text) {
    const spamIndicators = [
      /(.)\1{5,}/i, // Repeated characters
      /http[s]?:\/\//gi, // URLs
      /\b(buy now|click here|free money|winner|prize)\b/gi
    ];

    let spamScore = 0;
    spamIndicators.forEach(pattern => {
      if (pattern.test(text)) spamScore += 0.3;
    });

    return Math.min(spamScore, 1);
  }

  calculateSeverity(maxScore) {
    if (maxScore >= 0.9) return 'critical';
    if (maxScore >= 0.8) return 'high';
    if (maxScore >= 0.6) return 'medium';
    return 'low';
  }

  basicModeration(text) {
    // Fallback keyword-based moderation
    const toxicKeywords = ['hate', 'kill', 'die', 'stupid', 'idiot'];
    const lowerText = text.toLowerCase();
    
    let toxicCount = 0;
    toxicKeywords.forEach(keyword => {
      if (lowerText.includes(keyword)) toxicCount++;
    });

    const isFlagged = toxicCount > 0;
    const severity = toxicCount >= 2 ? 'high' : 'medium';

    return {
      isFlagged,
      categories: isFlagged ? ['toxicity'] : [],
      scores: {
        toxicity: toxicCount * 0.4,
        harassment: 0,
        profanity: 0,
        spam: 0
      },
      severity: isFlagged ? severity : 'low'
    };
  }
}

module.exports = new ModerationService();