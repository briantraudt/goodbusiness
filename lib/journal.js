export const MAX_IMAGE_BYTES = 2_500_000;
export const MAX_TEXT = 30_000;
export function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '1000-01-01') return false;
  const parsed = new Date(date + 'T00:00:00Z');
  return !isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}
export function normalizeEntries(entries, fromAI = false) {
  if (!Array.isArray(entries) || !entries.length || entries.length > 30) throw new Error('No usable entries were found.');
  return entries.map(entry => {
    if (!entry || typeof entry.text !== 'string' || !entry.text.trim() || entry.text.length > MAX_TEXT) throw new Error('An entry is empty or too long.');
    const valid = validDate(entry.date);
    if (!fromAI && entry.date && !valid) throw new Error('Please enter a valid date.');
    const date = valid ? entry.date : null;
    const date_note = typeof entry.date_note === 'string' ? entry.date_note.slice(0, 500) : '';
    const notes = typeof entry.notes === 'string' ? entry.notes.slice(0, 1000) : '';
    return {date, text:entry.text.trim(), date_note, notes, reviewed:!fromAI && entry.reviewed === true};
  });
}
export function chronological(pages) {
  return pages.flatMap(page => page.entries.map((entry,index)=>({entry,index,page})))
    .sort((a,b)=>(a.entry.date || '9999-99-99').localeCompare(b.entry.date || '9999-99-99') || a.page.created_at.localeCompare(b.page.created_at) || a.index-b.index);
}
export function markdown(pages) {
  const output = chronological(pages).map(({entry,page}) => {
    const flags = [!entry.reviewed && 'AI transcription — not yet reviewed', entry.date_note, entry.notes].filter(Boolean);
    return '## '+(entry.date || 'Undated')+'\n\n'+entry.text+'\n\n'+
      (flags.length ? '_Review: '+flags.join('; ')+'_\n\n' : '')+
      '_Source: '+page.file_name.replace(/[\r\n]/g,' ')+'_';
  });
  return '# Journal\n\n'+output.join('\n\n---\n\n')+'\n';
}
