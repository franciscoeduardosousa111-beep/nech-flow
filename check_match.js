const fs = require('fs');
const panel = fs.readFileSync('src/components/finance/FinancePanel.tsx', 'utf8');
const transactions = fs.readFileSync('src/components/finance/TransactionsTab.tsx', 'utf8');
const combined = panel + transactions;
const regex = /Dados de exemplo|mock|Math\.random/i;
console.log('Match:', regex.test(combined));

let match;
while ((match = regex.exec(combined)) !== null) {
  console.log('Found:', match[0], 'at index', match.index);
  console.log('Context:', combined.substring(Math.max(0, match.index - 30), match.index + 30));
}