<script lang="ts">
  import type {PreviewJob} from './job-board-preview';
  let {job,selected,onInspect}:{job:PreviewJob;selected:boolean;onInspect:()=>void}=$props();
</script>

<button type="button" class="notice" class:selected aria-pressed={selected} onclick={onInspect} data-job={job.id}>
  <span class="pins" aria-hidden="true"></span>
  <span class="notice-top"><span class="sketch" aria-hidden="true">{job.symbol}</span><span class="family">{job.family} · {job.skill}</span></span>
  <strong class="title">{job.title}</strong>
  <span class="employer">{job.employer} · {job.faction}</span>
  <span class="description">{job.description}</span>
  <span class="terms">
    <span><small>PAY</small><strong>{job.pay} coins</strong></span>
    <span><small>DISTANCE</small><strong>{job.distance} min walk</strong></span>
    <span><small>WORK</small><strong>{job.minutes} min</strong></span>
    <span><small>RISK</small><strong class:moderate={job.risk==='Moderate'}>{job.risk}</strong></span>
  </span>
  <span class="inspect">{selected?'Selected':'Inspect notice'} <span aria-hidden="true">›</span></span>
</button>

<style>
  .notice{position:relative;isolation:isolate;display:flex;flex-direction:column;text-align:left;gap:6px;min-width:0;width:100%;min-height:230px;padding:23px 19px 14px;color:#3c2716;font:inherit;cursor:pointer;border:1px solid #987044;border-radius:5px;background:#e7c68d url('/locations/job-board/JobItemBackground.webp') center/100% 100% no-repeat;box-shadow:0 3px 7px #100b07a0;transition:box-shadow .15s,border-color .15s}
  .pins::before,.pins::after{content:'';position:absolute;top:7px;width:9px;height:9px;border-radius:50%;background:radial-gradient(circle at 35% 25%,#f2d197,#8a5f32 62%,#4d351e);box-shadow:1px 2px 2px #573c26aa}
  .pins::before{left:12px}.pins::after{right:12px}
  .notice:hover,.notice.selected{border-color:#f8d28a;box-shadow:0 0 0 2px #d6a351,0 4px 10px #100b07b0}
  .notice:focus-visible{outline:3px solid #fff0bf;outline-offset:3px}
  .notice-top{display:flex;align-items:center;gap:8px;min-width:0}
  .sketch{font-size:22px;line-height:1;color:#77512e}
  .family{font:600 10px/1.25 var(--pall-font-label,Arial,sans-serif);text-transform:uppercase;letter-spacing:.075em;overflow-wrap:anywhere;color:#6b4b30}
  .title{font:700 clamp(17px,1.6vw,22px)/1.12 var(--pall-font-reading,Georgia,serif);overflow-wrap:anywhere}
  .employer{font-size:12px;color:#68492f}
  .description{font-size:14px;line-height:1.32;min-height:2.65em}
  .terms{display:grid;grid-template-columns:1fr 1fr;gap:7px 10px;border-top:1px solid #9c724c75;padding-top:8px;margin-top:auto}
  .terms>span{display:grid;gap:2px;min-width:0}
  small{font:600 9px/1.2 var(--pall-font-label,Arial,sans-serif);letter-spacing:.09em;color:#735032}
  .terms strong{font-size:13px;overflow-wrap:anywhere}
  .moderate{color:#85451d}
  .inspect{display:flex;justify-content:space-between;margin-top:3px;padding-top:6px;border-top:1px solid #9c724c70;font-size:12px;font-weight:700;color:#674321}
  @media(prefers-reduced-motion:reduce){.notice{transition:none}}
</style>
