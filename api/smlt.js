export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { tool, input, intensity } = req.body;

  if (!tool || !input) {
    return res.status(400).json({ error: 'Missing tool or input' });
  }

  const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
  if (!ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: 'API key not configured' });
  }

  const levels = ['BARELY WARM','MILD','MEDIUM RARE','WELL DONE','NUCLEAR'];
  const roastLevel = levels[(intensity||3)-1];

  const prompts = {
    resume_roast: `You are SMLT Resume Roaster. Roast intensity: ${roastLevel}. Analyse this resume and respond ONLY in JSON: {"score":7.5,"meme_reaction":"funny reaction here","bugs":[{"severity":"critical","issue":"problem","fix":"solution"}],"ats_score":75,"top_strength":"best thing","biggest_gap":"main issue to fix"}. Resume: ${input}`,
    ats_check: `Analyse resume vs job description. Respond ONLY in JSON: {"match_score":75,"matched_keywords":["keyword"],"missing_keywords":["keyword"],"missing_critical":["keyword"],"recommendation":"action plan","verdict":"Gen Z verdict"}. Resume: ${JSON.stringify(input)}`,
    auto_fix: `Rewrite this resume to be stronger. Respond ONLY in JSON: {"improved_summary":"better summary","improved_bullets":[{"original":"old","improved":"new","why":"reason"}],"keywords_added":["keyword"],"score_before":7,"score_after":9}. Resume: ${input}`,
    job_match: `Analyse job fit. Respond ONLY in JSON: {"match_percent":75,"strong_matches":["skill"],"gaps":[{"gap":"missing","how_to_bridge":"solution"}],"apply_verdict":"YES","apply_reason":"reason","timeline_to_ready":"now"}. Data: ${JSON.stringify(input)}`,
    linkedin_gen: `Generate LinkedIn content. Respond ONLY in JSON: {"headline":"punchy headline","summary":"3 paragraph about section","open_to_work_note":"optional note","top_skills":["skill"]}. Experience: ${input}`,
    interview_prep: `Generate interview prep. Respond ONLY in JSON: {"likely_questions":[{"question":"q","why_asked":"why","strong_answer":"STAR answer"}],"watch_out":["red flag"],"your_questions_to_ask":["smart question"],"confidence_score":8}. Resume: ${input}`,
    test_cases: `Generate test cases. Respond ONLY in JSON: {"feature_understood":"what you understood","test_cases":[{"id":"TC-001","type":"positive","title":"title","steps":["step"],"expected":"result","priority":"P1"}],"coverage_areas":["area"],"missing_info":["what would help"]}. Feature: ${input}`,
    bug_report: `Format as JIRA bug report. Respond ONLY in JSON: {"title":"bug title","severity":"P1","environment":"env","steps_to_reproduce":["step"],"expected_result":"expected","actual_result":"actual","impact":"impact","attachments_needed":["what"],"jira_labels":["label"],"root_cause_hypothesis":"probable cause"}. Notes: ${input}`,
    api_checklist: `Generate API test checklist. Respond ONLY in JSON: {"endpoint_understood":"what","checklist":[{"category":"Authentication","test":"what to test","priority":"P0"}],"tools_needed":["tool"],"key_risks":["risk"]}. Endpoint: ${input}`,
    sql_builder: `Generate QA SQL queries. Respond ONLY in JSON: {"queries":[{"purpose":"what this validates","sql":"SELECT * FROM table","explanation":"what to look for"}],"tables_assumed":["table"],"tips":["tip"]}. Need: ${input}`,
    rtm_gen: `Create RTM. Respond ONLY in JSON: {"rtm":[{"req_id":"REQ-001","requirement":"req","test_case_ids":["TC-001"],"status":"Not Started","priority":"P1"}],"coverage_percent":80,"untested_requirements":["req"]}. Stories: ${input}`,
    release_checklist: `Generate release checklist. Respond ONLY in JSON: {"checklist":[{"category":"Testing","item":"check item","owner":"QA","critical":true}],"release_type_assumed":"type","estimated_time":"2 hours","go_no_go_criteria":["must be true"]}. Release: ${input}`,
    therapist: `You are SMLT Therapist Mode — a wise funny QA career mentor. Respond ONLY in JSON: {"reflection":"what I heard","what_i_sense":"deeper thing","clarifying_question":"one question","three_paths":[{"path":"option","if_this_is_right":"when","honest_take":"your view"}],"therapist_note":"warm human note"}. Situation: ${input}`,
    trust_issue: `Show full decision transparency. Respond ONLY in JSON: {"request_understood":"what","chosen_path":{"name":"approach","reason":"why","risk_rate":"low","risk_percent":8,"pros":["pro"],"cons":["con"]},"other_paths_considered":[{"name":"approach","why_not_chosen":"reason","risk_rate":"high","risk_percent":60,"pros":["pro"],"cons":["con"]}],"final_output":"the actual answer","override_note":"if they want different path"}. Request: ${input}`,
    rage_bait: `Confirm before acting. Respond ONLY in JSON: {"about_to_do":"what I plan","why_this_approach":"reasoning","step_by_step_plan":["step"],"what_i_wont_do":["thing and why"],"pros":["pro"],"cons":["con"],"confirmation_question":"You good with this? 😤","if_confirmed_output":"what will be generated"}. Request: ${input}`
  };

  const prompt = prompts[tool];
  if (!prompt) return res.status(400).json({ error: 'Unknown tool' });

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 2000,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data.error?.message });

    const text = data.content[0].text;
    const clean = text.replace(/```json\n?/g,'').replace(/```\n?/g,'').trim();

    try {
      return res.status(200).json({ success: true, data: JSON.parse(clean), tool });
    } catch {
      return res.status(200).json({ success: true, data: { raw: text }, tool });
    }
  } catch(err) {
    return res.status(500).json({ error: err.message });
  }
}
