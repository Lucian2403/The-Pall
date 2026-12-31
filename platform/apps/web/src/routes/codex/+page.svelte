<script lang="ts">
  import type {CodexSection} from '@the-pall/game-core/combat-foundation';
  let {data}:{data:{sections:CodexSection[]}}=$props();
</script>

<svelte:head><title>The Pall — Codex: Combat</title></svelte:head>
<main class="codex">
  <header>
    <p class="overline">CODEX</p>
    <h1>Combat</h1>
    <p class="lead">How fighting works in The Pall. Every figure on this page is read from the same definitions the combat engine uses.
      Values marked as balancing candidates may still change.</p>
    <nav aria-label="Codex sections">
      <ul>
        {#each data.sections as section (section.id)}
          <li><a href={'#'+section.id}>{section.title}</a></li>
        {/each}
      </ul>
    </nav>
  </header>
  {#each data.sections as section (section.id)}
    <section id={section.id} aria-labelledby={section.id+'-title'}>
      <h2 id={section.id+'-title'}>{section.title}</h2>
      {#each section.paragraphs as paragraph (paragraph)}<p>{paragraph}</p>{/each}
      {#each section.tables as table (table.caption)}
        <table>
          <caption>{table.caption}</caption>
          <thead><tr>{#each table.columns as column (column)}<th scope="col">{column}</th>{/each}</tr></thead>
          <tbody>
            {#each table.rows as row,i (i)}
              <tr>{#each row as cell,j (j)}{#if j===0}<th scope="row">{cell}</th>{:else}<td>{cell}</td>{/if}{/each}</tr>
            {/each}
          </tbody>
        </table>
      {/each}
    </section>
  {/each}
</main>

<style>
  .codex{box-sizing:border-box;max-width:880px;margin:0 auto;padding:28px 20px 60px;color:#2b1c11;
    background:#ead9b9;min-height:100vh;font:16px/1.6 var(--pall-font-reading,Georgia,serif)}
  .overline{margin:0;font:700 11px/1.2 Arial,sans-serif;letter-spacing:.14em;color:#6b4e33}
  h1{margin:4px 0 8px;font:700 34px/1.15 Georgia,serif}
  h2{margin:34px 0 8px;padding-top:12px;border-top:2px solid #b99e7e;font:700 24px/1.2 Georgia,serif}
  .lead{max-width:70ch}
  nav ul{display:flex;flex-wrap:wrap;gap:6px 14px;padding:0;margin:14px 0 0;list-style:none}
  nav a{color:#5b2d16;font-weight:700}
  p{max-width:75ch;margin:0 0 12px}
  table{border-collapse:collapse;margin:12px 0 20px;width:100%;font-size:14px}
  caption{text-align:left;font-weight:700;padding:0 0 4px;color:#4a2f1b}
  th,td{padding:6px 9px;border:1px solid #b99e7e;text-align:left;vertical-align:top}
  thead th{background:#d6ba92}
  tbody th{font-weight:700;background:#f0e1c4}
</style>
