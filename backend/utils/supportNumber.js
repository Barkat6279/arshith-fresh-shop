// One support number for customers. Chat answers and settings saved in the database before 23 Dec 2026
// still hold the old one, so it is swapped when they are read. The saved records are not changed.
const both = /\[?\+?91[ -]?9945676029\]?(?:\(https:\/\/wa\.me\/919945676029\))?\s*(?:&|or|\/)\s*(?=\[?\+?91[ -]?8618471424)/g;
const swap = text => text.replace(both, '').replace(/9945676029/g, '8618471424').replace(/99456 76029/g, '86184 71424');
const withCurrentNumber = saved => JSON.parse(swap(JSON.stringify(saved)));
module.exports = { withCurrentNumber };
