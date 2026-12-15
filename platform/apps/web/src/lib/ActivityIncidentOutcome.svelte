<script lang="ts">
 let {description}:{description:string}=$props();
</script>
<section class="incident-outcome" aria-label="Incident outcome" role="status">
 <p class="activity-explanation">{description}</p>
</section>
<style>
 .incident-outcome{border-top:1px solid var(--activity-rule,#9c754b);margin:12px 0;padding:8px 0;color:var(--activity-ink,#20140c)}
 p{font-weight:700;margin:4px 0;overflow-wrap:anywhere}
</style>
