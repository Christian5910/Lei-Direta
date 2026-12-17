/** CP04: semantic tokens; 3.4.19 is canonical. Preserve native HTML defaults. */
module.exports = {
  content: { relative: true, files: ['./tools/build_pages.py','./assets/*.js','./design/class-contract.html','./index.html','./{temas,legislacao,glossario,busca,ferramentas,espaco,sobre}/**/*.html'] },
  corePlugins: { preflight: false },
  theme: {
    screens: { sm:'640px', md:'768px', nav:'768px', lg:'1024px', reading:'1260px', xl:'1280px', '2xl':'1536px' },
    extend: {
      colors: { bg:'var(--bg)', paper:'var(--paper)', ink:'var(--ink)', muted:'var(--muted)', line:'var(--line)', accent:'var(--green)', soft:'var(--soft)', warn:'var(--warn)', header:'var(--header)', 'on-header':'var(--on-header)', focus:'var(--focus)', danger:'var(--danger)', brand:'var(--brand)', gold:'var(--gold)', 'gold-edge':'var(--gold-edge)', footer:'var(--footer)' },
      fontFamily:{ body:'var(--body)', editorial:'var(--display)' },
      borderRadius:{ panel:'var(--radius)', control:'8px' },
      boxShadow:{ card:'var(--shadow)' },
      spacing:{ touch:'44px' },
      transitionDuration:{ quick:'140ms' }
    }
  }
};
