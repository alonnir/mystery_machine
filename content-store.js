// Firestore records are the only content source. These are in-memory views, not seed data.
(function(root) {
    const sections = ['vocabulary', 'latin', 'sayings', 'britam', 'avsb'];
    function record(id, data) {
        if (data.schemaVersion !== 2 || !sections.includes(data.section) || !data.word || !data.definition) {
            throw new Error('Incomplete learning content. Please reconnect and reload.');
        }
        return {pronunciation:'', ...data, firestoreId:id, id:data.progressId || id};
    }
    function group(records) {
        const result = Object.fromEntries(sections.map(section => [section, []]));
        for (const word of records) result[word.section].push(word);
        return result;
    }
    function normalizeWord(word) {
        return word.normalize('NFKC').trim().toLocaleLowerCase('en-GB');
    }
    function newId(section, word) {
        if (!sections.includes(section)) throw new Error('Unknown content section');
        return section + '__' + encodeURIComponent(normalizeWord(word));
    }
    // AI output may add descriptive fields, never IDs, ownership or the base definition.
    const detailKeys = {
        vocabulary:['partOfSpeech','etymology','britishPronunciation','rhymesWith','examples','synonyms','antonyms','wordFamily','usageNote'],
        latin:['literalTranslation','britishPronunciation','usageContext','examples','relatedTerms','commonMisuse'],
        sayings:['literalMeaning','originStory','examples','similarExpressions','tone','usageNote'],
        britam:['britishExample','americanExample','etymology','funFact','confusionRisk']
    };
    const arrayKeys = new Set(['rhymesWith','examples','synonyms','antonyms','wordFamily','relatedTerms','similarExpressions']);
    function details(section, value) {
        const result = {};
        for (const key of detailKeys[section] || []) {
            if (arrayKeys.has(key)) {
                if (Array.isArray(value[key]) && value[key].every(item => typeof item === 'string')) result[key] = value[key];
            } else if (typeof value[key] === 'string') result[key] = value[key];
        }
        return result;
    }
    const api = {sections,record,group,normalizeWord,newId,details};
    if (typeof module !== 'undefined') module.exports = api;
    else root.ContentStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
