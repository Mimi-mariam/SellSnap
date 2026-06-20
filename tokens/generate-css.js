const fs = require('fs');

const colorTokensPath = 'color-tokens.json';
const typoTokensPath = 'design-tokens.tokens.json';

const colorData = JSON.parse(fs.readFileSync(colorTokensPath, 'utf8'));
const typoData = JSON.parse(fs.readFileSync(typoTokensPath, 'utf8'));

// Utility to convert camelCase or Space Case to kebab-case
const kebabCase = (str) => {
    return str
        .replace(/([a-z])([A-Z])/g, '$1-$2')
        .replace(/\s+/g, '-')
        .toLowerCase();
};

// Utility to resolve color references like "{color.palette.primary.100}"
function resolveColorRef(ref, root) {
    if (typeof ref !== 'string' || !ref.startsWith('{') || !ref.endsWith('}')) {
        return ref;
    }
    const path = ref.slice(1, -1).split('.');
    let current = root;
    for (const p of path) {
        if (current[p] !== undefined) {
            current = current[p];
        } else {
            return ref; // Unresolvable reference
        }
    }
    // Recursively resolve if the value is another reference
    return resolveColorRef(current, root);
}

let css = '/* Generated CSS Variables from Design Tokens */\n\n';

// ========== LIGHT THEME (Default) & TYPOGRAPHY ==========
css += ':root {\n';
css += '  /* Color Roles: Light Theme */\n';
for (const [role, value] of Object.entries(colorData.color.role.light)) {
    const resolved = resolveColorRef(value, colorData);
    css += `  --color-${kebabCase(role)}: ${resolved};\n`;
}

css += '\n  /* Typography Systems */\n';
const typography = typoData.typography;
if (typography) {
    for (const [groupName, props] of Object.entries(typography)) {
        const groupKebab = kebabCase(groupName);
        for (const [propName, propData] of Object.entries(props)) {
            let val = propData.value;
            // Append px to non-zero numerical dimensions
            if (propData.type === 'dimension' && typeof val === 'number' && val !== 0) {
                val += 'px';
            }
            css += `  --font-${groupKebab}-${kebabCase(propName)}: ${val};\n`;
        }
    }
}
css += '}\n\n';

// ========== DARK THEME ==========
css += '/* Color Roles: Dark Theme */\n';
css += '@media (prefers-color-scheme: dark) {\n';
css += '  :root {\n';
for (const [role, value] of Object.entries(colorData.color.role.dark)) {
    const resolved = resolveColorRef(value, colorData);
    css += `    --color-${kebabCase(role)}: ${resolved};\n`;
}
css += '  }\n';
css += '}\n';

// Output all to one CSS file
fs.writeFileSync('tokens.css', css, 'utf8');
console.log('Successfully generated tokens.css from token files.');
