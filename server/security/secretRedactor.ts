export interface SecretMatch {
  type: string;
  line: number;
  previewRedacted: string;
}

export interface RedactionResult {
  redactedText: string;
  hasSecrets: boolean;
  matches: SecretMatch[];
}

interface SecretPattern {
  name: string;
  regex: RegExp;
  replacement: string;
}

const SECRET_PATTERNS: SecretPattern[] = [
  {
    name: 'Private Key Block',
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
    replacement: '[REDACTED_PRIVATE_KEY_BLOCK]',
  },
  {
    name: 'Google / Gemini API Key',
    regex: /\bAIza[0-9A-Za-z\-_]{30,45}\b/g,
    replacement: '[REDACTED_GOOGLE_API_KEY]',
  },
  {
    name: 'OpenAI / Stripe / Bearer Token',
    regex: /\b(?:sk-(?:live|test|proj-)?[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{30,}|hf_[0-9A-Za-z]{30,}|xox[baprs]-[0-9A-Za-z-]{15,})\b/g,
    replacement: '[REDACTED_API_TOKEN]',
  },
  {
    name: 'AWS Access Key ID',
    regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
    replacement: '[REDACTED_AWS_KEY_ID]',
  },
  {
    name: 'Database Connection URI with Credentials',
    regex: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|mssql):\/\/[^:\s/'"`]+:[^@\s'"`]+@[^\s'"`]+/gi,
    replacement: '[REDACTED_DATABASE_URI]',
  },
  {
    name: 'JWT Token',
    regex: /\beyJ[A-Za-z0-9\-_]{10,}\.[A-Za-z0-9\-_]{10,}\.[A-Za-z0-9\-_]{10,}\b/g,
    replacement: '[REDACTED_JWT]',
  },
  {
    name: 'Hardcoded Secret Assignment',
    regex: /((?:api[_-]?key|secret[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key|client[_-]?secret|db[_-]?password|database[_-]?password|jwt[_-]?secret|session[_-]?secret|password|passwd)\s*[:=]\s*['"`])(?!\[REDACTED_)([^'"`\r\n]{8,})(['"`])/gi,
    replacement: '$1[REDACTED_SECRET]$3',
  },
  {
    name: 'Env File Secret Value',
    // A value expression (env lookup, function call result, or parenthesised
    // concatenation) is not a hardcoded literal: `key = os.getenv(...)` and
    // `key = ('sk-or-' + suffix)` in test fixtures must not be flagged.
    regex: /^([A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIALS|PRIVATE|DSN|AUTH)[A-Z0-9_]*\s*=\s*)(?!['"]?(?:MY_|YOUR_|example|placeholder|changeme|\$\{|<|\[REDACTED_|\s*$))(?!\s*(?:\(|os\.getenv|os\.environ|process\.env|import\.meta\.env|environ\.get|getenv\()|[\w.]+\s*\()([^\r\n#]{6,})/gim,
    replacement: '$1[REDACTED_ENV_VALUE]',
  },
];

export function redactSecrets(input: string, filePath?: string): RedactionResult {
  if (!input) {
    return { redactedText: '', hasSecrets: false, matches: [] };
  }

  const matches: SecretMatch[] = [];
  const isExampleEnv = filePath ? /\.env\.(example|sample|template)$/i.test(filePath) : false;

  // Remove full private-key blocks before line redaction, preserving source coordinates.
  const privateKey = SECRET_PATTERNS[0];
  privateKey.regex.lastIndex = 0;
  const maskedInput = input.replace(privateKey.regex,(block:string,offset:number)=>{
    const prefix = input.slice(0,offset);
    matches.push({type:privateKey.name,line:prefix.split(/\r?\n/).length,previewRedacted:privateKey.replacement});
    return privateKey.replacement+(block.match(/\r?\n/g)?.join('')||'');
  });
  const lines = maskedInput.split(/\r?\n/);
  const redactedLines = lines.map((line, index) => {
    let currentLine = line;
    for (const pattern of SECRET_PATTERNS) {
      if (isExampleEnv && pattern.name === 'Env File Secret Value') {
        continue;
      }
      pattern.regex.lastIndex = 0;
      if (pattern.regex.test(currentLine)) {
        pattern.regex.lastIndex = 0;
        const replaced = currentLine.replace(pattern.regex, pattern.replacement);
        if (replaced !== currentLine) {
          matches.push({
            type: pattern.name,
            line: index + 1,
            previewRedacted: replaced.trim().slice(0, 140),
          });
          currentLine = replaced;
        }
      }
    }
    return currentLine;
  });

  const redactedText = redactedLines.join('\n');

  return {
    redactedText,
    hasSecrets: matches.length > 0,
    matches,
  };
}

export function wrapUntrustedSource(filePath: string, content: string): string {
  const { redactedText } = redactSecrets(content, filePath);
  return `<untrusted_project_file path="${filePath.replace(/"/g, '')}">\n${redactedText}\n</untrusted_project_file>`;
}
