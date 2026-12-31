(function () {
  "use strict";

  let KB = null;
  let lang = "zh";
  let activeCaseId = null;
  let selectedCompIds = [];
  let selectedIntIds = [];
  let activeModalityFilter = "all";

  const compById = new Map();
  const intById = new Map();
  const evidenceById = new Map();

  const RISK_RANK = { high: 3, medium: 2, unknown: 1, low: 0 };
  const ORTHOGONAL_SAFE_FLAGS = new Set([
    "safe_head_elevated_neutral_care",
    "safe_supportive_neutral_care",
  ]);
  const NEGATION_RE =
    /(?:\bno\b|\bwithout\b|\bdenies\b|\bdenied\b|\bnegative for\b|\bruled out\b|无|未见|排除|否认|不伴|未发生)\s*(?:[a-z]+\s+){0,2}$/i;

  const MOD_META = {
    pharmacologic: { icon: "💊", zh: "药物", en: "Medication" },
    device: { icon: "🫁", zh: "器械", en: "Device" },
    nursing: { icon: "👩‍⚕️", zh: "护理", en: "Nursing" },
  };

  const UI_STRINGS = {
    zh: {
      docTitle: "术后卫士 · 围术期与 AICU 医嘱安全核查助手",
      heroTitle: "🩺 术后卫士 · 围术期与 AICU 医嘱安全核查助手",
      heroDesc:
        "当术后患者出现急性并发症（如低血压、肝肾损伤、新吻合口、肠麻痹）时，帮医生和护士 3 秒核查手头拟执行的<strong>【用药 · 呼吸物理器械 · 护理操作】</strong>有无禁忌冲突，并直接给出替代方案与床旁监护重点。",
      step1: "① 选案例或填患者状况",
      step2: "② 自动核查禁忌冲突",
      step3: "③ 看红黄绿灯及医护建议",
      quickTitle: "👆 快速体验：点选任意 1 个术后患者，立即查看核查结果",
      customSummary: "✍️ 查您手头的患者（极简 2 步 · 点击展开自定义核查）",
      freetextLabel: "⚡ 一句话快速识别（选填，输入关键词自动匹配并发症与待查医嘱）",
      freetextPlaceholder: "例如：肝损想打丙帕他莫 / 肾衰打酮洛酸 / 食管术后想上无创呼吸机",
      step1Label: "第 1 步 · 患者当前出现了什么术后问题？（全部 48 种术后并发症，可搜索多选）",
      compPlaceholder: "搜索术后并发症（如：肝损、肾损伤、低血压、吻合口、肠麻痹、血栓…）",
      step2Label: "第 2 步 · 准备执行什么药 / 器械 / 护理操作？（全部 56 项；留空可一键列出全部高危红线）",
      intPlaceholder: "搜索拟执行的药、器械或护理操作（如：丙帕他莫、酮洛酸、无创呼吸机、胃管、气压泵…）",
      modAll: "全部 (56)",
      modPharm: "💊 药物 (24)",
      modDev: "🫁 器械 (16)",
      modNurse: "👩‍⚕️ 护理 (16)",
      runBtn: "🔍 立即核查安全性",
      clearBtn: "🧹 清空重填",
      legendTitle: "🚦 结果怎么解读？（红黄绿灯行动说明）",
      legendHtml: `
        <div class="legend-item">🔴 <strong class="c-high">禁用拦截</strong>：严重冲突或致命风险 ➔ <strong>请暂停执行，立即联系医生更换方案</strong></div>
        <div class="legend-item">🟠 <strong class="c-medium">谨慎调整</strong>：存在相对风险 ➔ <strong>需减量、先纠正前提指标或加密床旁监护</strong></div>
        <div class="legend-item">🟢 <strong class="c-low">安全可行</strong>：与当前病情无冲突 ➔ <strong>可按常规医嘱与护理规范执行</strong></div>
        <div class="legend-item">🔵 <strong class="c-unknown">建议会诊</strong>：属利弊两难特殊情况 ➔ <strong>建议请上级医师/多学科床旁复核</strong></div>
      `,
      verdictsTitle: "📋 逐项核查结论与白话解读",
      rolesTitle: "🩺 分角色具体行动建议（医生 · 护士各看各的）",
      physicianTitle: "👨‍⚕️ 给医生 / 麻醉医生的调整与替代建议",
      nurseTitle: "👩‍⚕️ 给床旁护士的执行与监护重点",
      evidenceSummary: (n) => `📖 点击查看权威临床指南与药品说明书依据（共 ${n} 条）`,
      footer:
        "临床提示：本工具依据权威临床指南与药品说明书提供围术期医嘱安全参考，最终诊疗、麻醉与护理决策请由执业医护结合患者床旁实际确认执行。",
      currentPatientPrefix: "📋 当前核查患者：",
      againstCondition: "针对当前病情：",
      reasonPrefix: "原因解读：",
      autoDiscoverMsg:
        "💡 您未勾选具体医嘱，系统已自动列出该术后并发症下最需警惕的高危禁忌红线清单。",
      needInputMsg:
        "请先在第 1 步选择至少一项术后并发症，或在上方输入框简要填写患者病情（如“肝损想打丙帕他莫”）。",
      detectedPrefix: "已自动识别：",
      selectedCount: (n) => (n > 0 ? `已选 ${n} 项` : ""),
      emptySearch: "未找到匹配项目，请尝试更换简短关键词。",
      badges: {
        high: "🔴 禁用拦截",
        medium: "🟠 谨慎调整",
        low: "🟢 安全可行",
        unknown: "🔵 建议会诊",
      },
      evTag: (i) => `指南依据 ${i}`,
      fdaLink: "FDA 说明书 / 来源 ↗",
    },
    en: {
      docTitle: "PostOpGuard · Perioperative & AICU Order Safety Helper",
      heroTitle: "🩺 PostOpGuard · Perioperative & AICU Order Safety Helper",
      heroDesc:
        "When a postoperative patient develops acute complications (e.g., hypotension, liver/kidney injury, fresh anastomosis, or ileus), check proposed <strong>medications, respiratory/physical devices, and bedside nursing procedures</strong> in 3 seconds—and immediately view safe alternatives and monitoring priorities.",
      step1: "① Pick a Case or Enter Patient",
      step2: "② Auto-Check Conflicts",
      step3: "③ Read Traffic-Light & Role Plan",
      quickTitle: "👆 Quick Try: Tap Any Postoperative Patient for Instant Results",
      customSummary: "✍️ Check Your Own Patient (2 Simple Steps · Tap to Expand)",
      freetextLabel: "⚡ Quick 1-Line Recognition (Optional — type keywords to auto-match)",
      freetextPlaceholder: "e.g., acute liver injury IV propacetamol / AKI ketorolac / esophagectomy NIV",
      step1Label: "Step 1 · What postoperative complication is present? (All 48 conditions)",
      compPlaceholder: "Search complications (e.g., Liver Injury, AKI, Hypotension, Anastomosis, Ileus)...",
      step2Label: "Step 2 · Which medication, device, or nursing order is planned? (All 56; leave blank to list all high-risk redlines)",
      intPlaceholder: "Search orders (e.g., Acetaminophen, Ketorolac, NIV, NGT, IPC)...",
      modAll: "All (56)",
      modPharm: "💊 Meds (24)",
      modDev: "🫁 Devices (16)",
      modNurse: "👩‍⚕️ Nursing (16)",
      runBtn: "🔍 Check Clinical Safety Now",
      clearBtn: "🧹 Clear",
      legendTitle: "🚦 How to Read the Traffic-Light Results",
      legendHtml: `
        <div class="legend-item">🔴 <strong class="c-high">Contraindicated · Hold</strong>: Severe conflict/risk ➔ <strong>Pause order &amp; contact physician for alternative</strong></div>
        <div class="legend-item">🟠 <strong class="c-medium">Caution · Adjust</strong>: Relative risk ➔ <strong>Reduce dose, correct baseline, or tighten monitoring</strong></div>
        <div class="legend-item">🟢 <strong class="c-low">Safe to Proceed</strong>: No conflict detected ➔ <strong>Execute per routine clinical &amp; nursing protocol</strong></div>
        <div class="legend-item">🔵 <strong class="c-unknown">Senior Review Advised</strong>: Clinical trade-off ➔ <strong>Consult senior attending / MDT before executing</strong></div>
      `,
      verdictsTitle: "📋 Order-by-Order Safety Verdict",
      rolesTitle: "🩺 Concrete Next Steps by Role (Physicians & Bedside Nurses)",
      physicianTitle: "👨‍⚕️ For Physicians & Anesthesiologists (Order Changes & Safe Alternatives)",
      nurseTitle: "👩‍⚕️ For Bedside Nurses (Execution & Monitoring Focus)",
      evidenceSummary: (n) => `📖 Tap to View Authoritative Clinical Guidelines & Drug Labels (${n} Sources)`,
      footer:
        "Clinical Note: PostOpGuard provides guideline-grounded perioperative safety guidance; final medical, anesthesia, and nursing decisions must be confirmed by licensed clinicians at the bedside.",
      currentPatientPrefix: "📋 Current Patient: ",
      againstCondition: "Against condition: ",
      reasonPrefix: "Why: ",
      autoDiscoverMsg:
        "💡 No specific order was selected; automatically listing the highest-risk contraindicated orders for this postoperative condition.",
      needInputMsg:
        "Please select at least one postoperative complication in Step 1 or enter brief clinical keywords above.",
      detectedPrefix: "Auto-matched: ",
      selectedCount: (n) => (n > 0 ? `${n} selected` : ""),
      emptySearch: "No matching items found; try a shorter keyword.",
      badges: {
        high: "🔴 Contraindicated · Hold",
        medium: "🟠 Caution · Adjust",
        low: "🟢 Safe to Proceed",
        unknown: "🔵 Senior Review Advised",
      },
      evTag: (i) => `Source ${i}`,
      fdaLink: "FDA Label / Source ↗",
    },
  };

  function escHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInlineMd(str) {
    return escHtml(str).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  }

  function hasNegationBefore(text, idx) {
    const prefix = text.slice(Math.max(0, idx - 18), idx);
    return NEGATION_RE.test(prefix);
  }

  function extractFromFreeText(rawText) {
    const text = String(rawText || "").trim();
    if (!text) return { compIds: [], intIds: [], patientFactors: [] };
    const lower = text.toLowerCase();

    const matchedA = [];
    const matchedB = [];
    const matchedPf = [];

    function scoreAliases(item) {
      let bestLen = 0;
      const candidates = [item.zh, item.en, ...(item.aliases || [])];
      for (const rawAlias of candidates) {
        const alias = String(rawAlias || "").trim();
        if (!alias || alias.length < 2) continue;
        const al = alias.toLowerCase();
        const isAscii = /^[a-z0-9\s\-+/.%]+$/i.test(al);
        if (isAscii && al.length <= 2) continue;
        let idx = -1;
        if (isAscii) {
          const escaped = al.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i");
          const m = re.exec(lower);
          if (m) idx = m.index;
        } else {
          idx = lower.indexOf(al);
        }
        if (idx >= 0 && !hasNegationBefore(lower, idx)) {
          if (al.length > bestLen) bestLen = al.length;
        }
      }
      return bestLen;
    }

    for (const c of KB.complications) {
      const sc = scoreAliases(c);
      if (sc > 0) matchedA.push({ id: c.id, score: sc });
    }
    for (const it of KB.interventions) {
      const sc = scoreAliases(it);
      if (sc > 0) matchedB.push({ id: it.id, score: sc });
    }

    // Also evaluate Clean KG regex clinical cues
    for (const cue of KB.cues || []) {
      for (const pat of cue.patterns || []) {
        try {
          const re = new RegExp(pat, "i");
          const m = re.exec(text);
          if (m && !hasNegationBefore(text, m.index)) {
            if (cue.kind === "a" && !matchedA.some((x) => x.id === cue.target)) {
              matchedA.push({ id: cue.target, score: m[0].length });
            } else if (cue.kind === "b" && !matchedB.some((x) => x.id === cue.target)) {
              matchedB.push({ id: cue.target, score: m[0].length });
            }
            break;
          }
        } catch (_e) {
          // ignore malformed regex
        }
      }
    }

    // Patient factor cues
    for (const [pfId, pfr] of Object.entries(KB.patient_factor_rules || {})) {
      for (const pat of pfr.patterns || []) {
        const pl = String(pat).toLowerCase();
        const idx = lower.indexOf(pl);
        if (idx >= 0 && !hasNegationBefore(lower, idx)) {
          matchedPf.push(pfId);
          break;
        }
      }
    }
    if (/(?:7[5-9]|[89]\d|10\d)\s*(?:岁|year|yo\b)/i.test(text) && !matchedPf.includes("elderly_frailty")) {
      matchedPf.push("elderly_frailty");
    }

    matchedA.sort((x, y) => y.score - x.score);
    matchedB.sort((x, y) => y.score - x.score);

    return {
      compIds: matchedA.slice(0, 3).map((x) => x.id),
      intIds: matchedB.slice(0, 4).map((x) => x.id),
      patientFactors: Array.from(new Set(matchedPf)),
    };
  }

  function matchRule(rule, aFlagSet, bFlagSet) {
    const aOk = (rule.a_flags || []).some((f) => aFlagSet.has(f));
    const bOk = (rule.b_flags || []).some((f) => bFlagSet.has(f));
    return aOk && bOk;
  }

  function evaluatePair(aObj, bObj, patientFactors) {
    const aFlags = new Set(aObj.flags || []);
    const bFlags = new Set(bObj.flags || []);
    const signals = [];

    for (const rule of KB.rules || []) {
      if (matchRule(rule, aFlags, bFlags)) {
        signals.push({
          rule_id: rule.id,
          risk_level: rule.severity,
          rationale_zh: rule.rationale_zh,
          recommendation_zh: rule.recommendation_zh,
          rationale_en: rule.rationale_en,
          recommendation_en: rule.recommendation_en,
          citations: rule.citations || [],
        });
      }
    }

    for (const pf of patientFactors || []) {
      const pfr = (KB.patient_factor_rules || {})[pf];
      if (!pfr) continue;
      const aReq = pfr.a_flags || [];
      const bReq = pfr.b_flags || [];
      const aOk = aReq.length === 0 || aReq.some((f) => aFlags.has(f));
      const bOk = bReq.length === 0 || bReq.some((f) => bFlags.has(f));
      if (aOk && bOk) {
        signals.push({
          rule_id: pfr.id,
          risk_level: pfr.severity,
          rationale_zh: pfr.rationale_zh,
          recommendation_zh: pfr.recommendation_zh,
          rationale_en: pfr.rationale_en,
          recommendation_en: pfr.recommendation_en,
          citations: [],
        });
      }
    }

    if (signals.length > 0) {
      let topRisk = "low";
      for (const s of signals) {
        if ((RISK_RANK[s.risk_level] || 0) > (RISK_RANK[topRisk] || 0)) {
          topRisk = s.risk_level;
        }
      }
      return { risk_level: topRisk, signals, shared_domains: [] };
    }

    // Explicit evidence gap -> unknown (Senior Review Advised)
    if (aFlags.has("evidence_gap_unstudied") || bFlags.has("evidence_gap_unstudied")) {
      return { risk_level: "unknown", signals: [], shared_domains: [], reason_kind: "gap" };
    }

    // Explicit safe rules -> low
    for (const srule of KB.safe_rules || []) {
      if (matchRule(srule, aFlags, bFlags)) {
        return {
          risk_level: "low",
          signals: [
            {
              rule_id: srule.id,
              risk_level: "low",
              rationale_zh: srule.rationale_zh,
              recommendation_zh: srule.recommendation_zh,
              rationale_en: srule.rationale_en,
              recommendation_en: srule.recommendation_en,
              citations: srule.citations || [],
            },
          ],
          shared_domains: [],
        };
      }
    }

    // Clean KG shared physiological domain bridge check
    const aDomSet = new Set(aObj.domains || []);
    const sharedDomains = (bObj.domains || []).filter((d) => aDomSet.has(d));

    const isOrthogonalSafe = (bObj.flags || []).some((f) => ORTHOGONAL_SAFE_FLAGS.has(f));
    if (isOrthogonalSafe && sharedDomains.length === 0) {
      return { risk_level: "low", signals: [], shared_domains: [], reason_kind: "orthogonal_safe" };
    }

    if (sharedDomains.length > 0) {
      return { risk_level: "medium", signals: [], shared_domains: sharedDomains, reason_kind: "kg_bridge" };
    }

    return { risk_level: "low", signals: [], shared_domains: [], reason_kind: "orthogonal_safe" };
  }

  function autoDiscoverHighRiskInterventions(compIds, patientFactors) {
    const scored = [];
    for (const bObj of KB.interventions) {
      let maxRank = -1;
      let sharedCount = 0;
      let hasRule = false;
      for (const aid of compIds) {
        const aObj = compById.get(aid);
        if (!aObj) continue;
        const ev = evaluatePair(aObj, bObj, patientFactors);
        const r = RISK_RANK[ev.risk_level] || 0;
        if (ev.signals.length > 0 && (ev.risk_level === "high" || ev.risk_level === "medium")) {
          hasRule = true;
        }
        if (r > maxRank) maxRank = r;
        sharedCount += (ev.shared_domains || []).length;
      }
      if (hasRule || maxRank >= 2) {
        scored.push({ id: bObj.id, hasRule: hasRule ? 1 : 0, rank: maxRank, shared: sharedCount });
      }
    }
    scored.sort((x, y) => y.hasRule - x.hasRule || y.rank - x.rank || y.shared - x.shared || x.id.localeCompare(y.id));
    if (scored.length > 0) {
      return scored.slice(0, 6).map((x) => x.id);
    }
    // Fallback to top Clean KG domain neighbors if complication has only rare/gap entries
    const fallback = [];
    for (const bObj of KB.interventions) {
      let cnt = 0;
      for (const aid of compIds) {
        const aObj = compById.get(aid);
        if (!aObj) continue;
        const aSet = new Set(aObj.domains || []);
        cnt += (bObj.domains || []).filter((d) => aSet.has(d)).length;
      }
      if (cnt > 0) fallback.push({ id: bObj.id, cnt });
    }
    fallback.sort((x, y) => y.cnt - x.cnt);
    return fallback.slice(0, 4).map((x) => x.id);
  }

  function retrieveEvidence(compIds, intIds, orderResults, topK) {
    const aSet = new Set(compIds);
    const bSet = new Set(intIds);
    const scored = [];

    for (const ev of KB.evidence || []) {
      const aHit = (ev.a_ids || []).filter((id) => aSet.has(id)).length;
      const bHit = (ev.b_ids || []).filter((id) => bSet.has(id)).length;
      if (aHit === 0 && bHit === 0) continue;
      let score = 0;
      if (aHit > 0 && bHit > 0) score += 20 + aHit * 3 + bHit * 3;
      else score += aHit * 4 + bHit * 3;
      if (ev.level === "A") score += 2.5;
      else if (ev.level === "B") score += 1.5;
      if (ev.pmid || ev.doi) score += 1.0;
      scored.push({ ev, score });
    }
    scored.sort((x, y) => y.score - x.score);

    const results = [];
    const seenKeys = new Set();

    function pushIfNew(item) {
      const key = item.pmid ? `pmid:${item.pmid}` : item.doi ? `doi:${item.doi}` : `t:${item.title.slice(0, 60)}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      results.push(item);
    }

    for (const s of scored) {
      if (results.length >= topK) break;
      pushIfNew(s.ev);
    }

    // Supplement with verified citations attached directly to triggered rules
    if (results.length < topK) {
      for (const ord of orderResults) {
        for (const sig of ord.signals || []) {
          for (const c of sig.citations || []) {
            if (results.length >= topK) break;
            if (!c.title) continue;
            pushIfNew({
              id: sig.rule_id,
              title: c.title,
              source: c.journal ? `${c.journal}${c.year ? ` (${c.year})` : ""}` : c.year || "Clinical Guideline",
              level: "A",
              year: c.year || "",
              pmid: c.pmid || "",
              doi: c.doi || "",
              url: c.url || "",
              snippet: "",
            });
          }
        }
      }
    }

    return results.slice(0, topK);
  }

  function buildGenericNurseBullet(item, isEn) {
    const mod = item.modality;
    const bName = isEn ? item.b_en : item.b_zh;
    if (item.risk_level === "high") {
      if (mod === "pharmacologic") {
        return isEn
          ? `**Verify Medication Hold (${bName})**: Confirm the flagged medication is paused at the bedside and reconcile combination orders before administering any analgesic or infusion.`
          : `**床旁双人核对停药（${bName}）**：立即核对治疗单与输液架，确认该标红药物已暂停执行并排查复方制剂，严防误用。`;
      }
      if (mod === "device") {
        return isEn
          ? `**Hold Flagged Device (${bName})**: Do not initiate or immediately remove/pause the device, post a clear bedside safety reminder, and monitor SpO2/hemodynamics q15-30min.`
          : `**暂停高危器械操作（${bName}）**：立即停用或切勿启动该器械，床头做好交班警示标识，每 15～30 分钟密切观察血氧与生命体征。`;
      }
      return isEn
        ? `**Pause Flagged Nursing Order (${bName})**: Hold this bedside procedure immediately, switch to safe supportive positioning/care, and notify the attending physician if symptoms worsen.`
        : `**暂停高危护理操作（${bName}）**：立即暂缓执行该项护理/营养操作，改用安全体位与保护性护理措施，病情变化时即刻呼叫医师。`;
    }
    if (item.risk_level === "medium") {
      return isEn
        ? `**Enhanced Monitoring (${bName})**: Verify dose/timing adjustments with the physician prior to execution and monitor vitals, intake/output, and symptom response closely.`
        : `**加强床旁监护（${bName}）**：执行前与医生确认减量或前提指标已纠正，执行后加密监测血压、血氧、出入量及局部体征变化。`;
    }
    return "";
  }

  function runClinicalAssessment(opts) {
    const isEn = lang === "en";
    const compIds = Array.from(new Set(opts.compIds || [])).filter((id) => compById.has(id));
    let intIds = Array.from(new Set(opts.intIds || [])).filter((id) => intById.has(id));
    const abnormalSignIds = Array.from(new Set(opts.abnormalSigns || []));
    const patientFactors = Array.from(new Set(opts.patientFactors || []));

    for (const sid of abnormalSignIds) {
      const sign = (KB.abnormal_signs || {})[sid];
      if (sign) {
        for (const pf of sign.implies_pf || []) {
          if (!patientFactors.includes(pf)) patientFactors.push(pf);
        }
      }
    }

    let autoDiscovered = false;
    if (compIds.length > 0 && intIds.length === 0) {
      intIds = autoDiscoverHighRiskInterventions(compIds, patientFactors);
      autoDiscovered = true;
    }

    const bestByB = new Map();
    for (const bid of intIds) {
      const bObj = intById.get(bid);
      if (!bObj) continue;
      for (const aid of compIds) {
        const aObj = compById.get(aid);
        if (!aObj) continue;
        const ev = evaluatePair(aObj, bObj, patientFactors);
        const entry = {
          a_id: aid,
          b_id: bid,
          a_zh: aObj.zh,
          a_en: aObj.en,
          b_zh: bObj.zh,
          b_en: bObj.en,
          modality: bObj.modality,
          risk_level: ev.risk_level,
          signals: ev.signals.slice(),
          shared_domains: ev.shared_domains || [],
          reason_kind: ev.reason_kind || "",
        };
        const prev = bestByB.get(bid);
        if (!prev || (RISK_RANK[ev.risk_level] || 0) > (RISK_RANK[prev.risk_level] || 0)) {
          bestByB.set(bid, entry);
        } else if ((RISK_RANK[ev.risk_level] || 0) === (RISK_RANK[prev.risk_level] || 0)) {
          const seenR = new Set(prev.signals.map((s) => s.rule_id));
          for (const s of entry.signals) {
            if (!seenR.has(s.rule_id)) prev.signals.push(s);
          }
        }
      }
    }

    const orderResults = Array.from(bestByB.values()).sort(
      (x, y) =>
        (RISK_RANK[y.risk_level] || 0) - (RISK_RANK[x.risk_level] || 0) ||
        (isEn ? x.b_en.localeCompare(y.b_en) : x.b_zh.localeCompare(y.b_zh))
    );

    const physicianBullets = [];
    const nurseBullets = [];
    const addUnique = (arr, items) => {
      const list = Array.isArray(items) ? items : [items];
      for (const it of list) {
        const s = String(it || "").trim();
        if (s && !arr.includes(s)) arr.push(s);
      }
    };

    for (const item of orderResults) {
      const bLbl = isEn ? item.b_en : item.b_zh;
      let plainReason = "";
      let matchedPlaybook = false;

      if (item.signals.length > 0) {
        for (const sig of item.signals) {
          const pairKey = `${sig.rule_id}|${item.b_id}`;
          const pairOverride = (KB.pair_plain_reasons || {})[pairKey];
          if (!plainReason) {
            plainReason = pairOverride ? pairOverride[lang] : isEn ? sig.rationale_en : sig.rationale_zh;
          }
          const pb = ((KB.playbooks || {})[sig.rule_id] || {})[lang];
          if (pb) {
            matchedPlaybook = true;
            addUnique(physicianBullets, pb.physician);
            addUnique(nurseBullets, pb.nurse);
          } else if (!(matchedPlaybook && sig.rule_id.startsWith("patient_factor::"))) {
            const rec = isEn ? sig.recommendation_en : sig.recommendation_zh;
            if (rec) {
              addUnique(physicianBullets, isEn ? `**${bLbl}**: ${rec}` : `**${bLbl}**：${rec}`);
            }
          }
        }
        if (!matchedPlaybook) {
          const nb = buildGenericNurseBullet(item, isEn);
          if (nb) addUnique(nurseBullets, nb);
        }
      } else if (item.risk_level === "low") {
        plainReason = isEn
          ? "No clinical conflict detected with the current postoperative state; safe to execute under standard clinical and nursing protocols."
          : "与患者当前术后病情无明显冲突，可按常规医嘱与围术期护理规范安全执行。";
        addUnique(
          physicianBullets,
          isEn
            ? `**${bLbl}**: Safe to proceed under standard perioperative dosing and monitoring.`
            : `**${bLbl}**：可按常规围术期规范执行，常规复评疗效与生命体征。`
        );
      } else if (item.risk_level === "unknown") {
        plainReason = isEn
          ? "Special clinical trade-off with limited uniform guideline consensus; please review with the senior physician or multidisciplinary team before executing."
          : "属于利弊两难或缺乏统一明确指南的特殊情况，建议先请上级医师或相关科室床旁复核后再决定。";
        addUnique(
          physicianBullets,
          isEn
            ? `**${bLbl}**: Avoid automatic clearance; review individualized benefit-risk with the attending team before ordering.`
            : `**${bLbl}**：建议暂缓直接执行，请上级医师结合患者具体化验与病情权衡获益与风险后再决定。`
        );
      } else {
        const domLabels = (item.shared_domains || [])
          .map((d) => ((KB.domains || {})[d] || {})[lang] || "")
          .filter(Boolean);
        if (domLabels.length > 0) {
          plainReason = isEn
            ? `Potential physiological overlap (${domLabels.join("; ")}); verify organ function, reduce intensity/dose if needed, and monitor closely at the bedside.`
            : `与当前术后病情在生理机制上存在交叉风险（涉及${domLabels.join("、")}），执行前需先复核前提指标、酌情调整剂量或加密床旁监护。`;
        } else {
          plainReason = isEn
            ? "Potential clinical conflict with current postoperative status; review dosing, timing, or safer alternatives."
            : "与当前术后病情存在潜在风险冲突，建议先复核剂量、执行时机或评估更安全的替代方案。";
        }
        addUnique(
          physicianBullets,
          isEn
            ? `**${bLbl}**: Re-evaluate dosing, timing, and safer alternatives against current organ function before proceeding.`
            : `**${bLbl}**：请结合当前肝肾功能与生命体征复核执行时机或调整剂量，必要时更换更安全替代方案。`
        );
        const nb = buildGenericNurseBullet(item, isEn);
        if (nb) addUnique(nurseBullets, nb);
      }

      item.plain_reason = plainReason;
    }

    if (nurseBullets.length === 0) {
      for (const sid of abnormalSignIds) {
        const sign = (KB.abnormal_signs || {})[sid];
        if (sign) addUnique(nurseBullets, isEn ? sign.nurse_en : sign.nurse_zh);
      }
    }

    if (nurseBullets.length === 0) {
      const hasHighOrMed = orderResults.some((o) => o.risk_level === "high" || o.risk_level === "medium");
      if (hasHighOrMed) {
        addUnique(
          nurseBullets,
          isEn
            ? [
                "**Verify Hold at Bedside**: Double-check that all red-flagged orders are paused before administration.",
                "**Focused Monitoring**: Check blood pressure, heart rate, SpO2, urine output, and surgical drains q15-30min until stable.",
                "**When to Escalate**: Notify the on-call physician immediately for SpO2 < 92%, worsening hypotension, or sudden mental status change.",
              ]
            : [
                "**床旁双人核对**：先核实所有标红的禁用医嘱已暂停执行，切勿误用。",
                "**密切监测体征**：每 15～30 分钟复测血压、心率、血氧及引流/尿量，直至病情平稳。",
                "**立即呼叫指征**：若出现血氧 < 92%、血压继续下降或意识突然改变，立刻呼叫值班医生。",
              ]
        );
      } else {
        addUnique(
          nurseBullets,
          isEn
            ? [
                "**Routine Bedside Execution**: Execute per standard postoperative nursing protocol and document patient tolerance.",
                "**Ongoing Surveillance**: Continue routine vital signs, pain score, and drain/urine monitoring; escalate if acute changes appear.",
              ]
            : [
                "**按常规规范执行**：可按围术期标准护理规范执行，并记录患者耐受与疗效反应。",
                "**动态观察体征**：继续常规监测生命体征、疼痛评分与出入量，如病情变化及时复核并通知医生。",
              ]
        );
      }
    }

    if (physicianBullets.length === 0) {
      addUnique(
        physicianBullets,
        isEn
          ? [
              "**Review Flagged Orders**: Re-evaluate each flagged order against current organ function and surgical anatomy.",
              "**Document Bedside Plan**: Confirm safe alternatives and clear bedside monitoring targets.",
            ]
          : [
              "**复核风险医嘱**：结合当前肝肾功能与手术部位逐项核查上方标红/标黄医嘱。",
              "**明确替代与监护目标**：停用冲突项目并开具安全替代方案，同时明确复查指标与监护重点。",
            ]
      );
    }

    const evidence = retrieveEvidence(compIds, intIds, orderResults, 5);

    return {
      patientSummary: opts.patientSummary || "",
      compIds,
      intIds,
      autoDiscovered,
      orderResults,
      physicianBullets,
      nurseBullets,
      evidence,
    };
  }

  /* ───────────────────────────── UI Rendering ───────────────────────────── */

  function renderStaticCopy() {
    const t = UI_STRINGS[lang];
    document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
    document.title = t.docTitle;
    document.getElementById("ui-hero-title").textContent = t.heroTitle;
    document.getElementById("ui-hero-desc").innerHTML = t.heroDesc;
    document.getElementById("ui-step-1").textContent = t.step1;
    document.getElementById("ui-step-2").textContent = t.step2;
    document.getElementById("ui-step-3").textContent = t.step3;
    document.getElementById("ui-quick-title").textContent = t.quickTitle;
    document.getElementById("ui-custom-summary-text").textContent = t.customSummary;
    document.getElementById("ui-freetext-label").textContent = t.freetextLabel;
    document.getElementById("free-text-input").placeholder = t.freetextPlaceholder;
    document.getElementById("ui-step1-label").textContent = t.step1Label;
    document.getElementById("comp-search-input").placeholder = t.compPlaceholder;
    document.getElementById("ui-step2-label").textContent = t.step2Label;
    document.getElementById("int-search-input").placeholder = t.intPlaceholder;
    document.getElementById("ui-mod-all").textContent = t.modAll;
    document.getElementById("ui-mod-pharm").textContent = t.modPharm;
    document.getElementById("ui-mod-dev").textContent = t.modDev;
    document.getElementById("ui-mod-nurse").textContent = t.modNurse;
    document.getElementById("btn-run-check").textContent = t.runBtn;
    document.getElementById("btn-clear-form").textContent = t.clearBtn;
    document.getElementById("ui-legend-title").textContent = t.legendTitle;
    document.getElementById("ui-legend-grid").innerHTML = t.legendHtml;
    document.getElementById("ui-verdicts-title").textContent = t.verdictsTitle;
    document.getElementById("ui-roles-title").textContent = t.rolesTitle;
    document.getElementById("ui-physician-title").textContent = t.physicianTitle;
    document.getElementById("ui-nurse-title").textContent = t.nurseTitle;
    document.getElementById("ui-footer").textContent = t.footer;

    document.getElementById("btn-lang-zh").classList.toggle("active", lang === "zh");
    document.getElementById("btn-lang-en").classList.toggle("active", lang === "en");
  }

  function renderQuickCases() {
    const grid = document.getElementById("quick-cases-grid");
    grid.innerHTML = "";
    for (const c of KB.quick_cases) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quick-btn" + (activeCaseId === c.id ? " active" : "");
      btn.dataset.caseId = c.id;
      btn.textContent = lang === "en" ? c.btn_en : c.btn_zh;
      btn.addEventListener("click", () => selectQuickCase(c.id));
      grid.appendChild(btn);
    }
  }

  function renderSelectedChips() {
    const t = UI_STRINGS[lang];
    const compBox = document.getElementById("selected-comp-chips");
    compBox.innerHTML = "";
    for (const cid of selectedCompIds) {
      const c = compById.get(cid);
      if (!c) continue;
      const chip = document.createElement("span");
      chip.className = "sel-chip";
      chip.innerHTML = `${escHtml(lang === "en" ? c.en : c.zh)} <button type="button" aria-label="remove">×</button>`;
      chip.querySelector("button").addEventListener("click", () => {
        selectedCompIds = selectedCompIds.filter((x) => x !== cid);
        renderSelectedChips();
        renderCompPicker();
      });
      compBox.appendChild(chip);
    }
    document.getElementById("comp-sel-count").textContent = t.selectedCount(selectedCompIds.length);

    const intBox = document.getElementById("selected-int-chips");
    intBox.innerHTML = "";
    for (const bid of selectedIntIds) {
      const it = intById.get(bid);
      if (!it) continue;
      const m = MOD_META[it.modality] || MOD_META.pharmacologic;
      const chip = document.createElement("span");
      chip.className = "sel-chip";
      chip.innerHTML = `${m.icon} ${escHtml(lang === "en" ? it.en : it.zh)} <button type="button" aria-label="remove">×</button>`;
      chip.querySelector("button").addEventListener("click", () => {
        selectedIntIds = selectedIntIds.filter((x) => x !== bid);
        renderSelectedChips();
        renderIntPicker();
      });
      intBox.appendChild(chip);
    }
    document.getElementById("int-sel-count").textContent = t.selectedCount(selectedIntIds.length);
  }

  function matchesSearch(item, q) {
    if (!q) return true;
    const ql = q.toLowerCase();
    if (item.zh.toLowerCase().includes(ql) || item.en.toLowerCase().includes(ql)) return true;
    return (item.aliases || []).some((a) => String(a).toLowerCase().includes(ql));
  }

  function renderCompPicker() {
    const q = document.getElementById("comp-search-input").value.trim();
    const container = document.getElementById("comp-picker-list");
    container.innerHTML = "";
    const catLabels = (KB.categories_a || {})[lang] || {};
    const grouped = new Map();

    for (const c of KB.complications) {
      if (!matchesSearch(c, q)) continue;
      const cat = c.category || "other";
      if (!grouped.has(cat)) grouped.set(cat, []);
      grouped.get(cat).push(c);
    }

    if (grouped.size === 0) {
      container.innerHTML = `<div class="picker-empty">${escHtml(UI_STRINGS[lang].emptySearch)}</div>`;
      return;
    }

    for (const [cat, items] of grouped.entries()) {
      const hdr = document.createElement("div");
      hdr.className = "picker-group-hdr";
      hdr.textContent = catLabels[cat] || cat;
      container.appendChild(hdr);

      const grid = document.createElement("div");
      grid.className = "picker-items-grid";
      for (const item of items) {
        const btn = document.createElement("button");
        btn.type = "button";
        const isSel = selectedCompIds.includes(item.id);
        btn.className = "pick-pill" + (isSel ? " selected" : "");
        btn.textContent = lang === "en" ? item.en : item.zh;
        btn.addEventListener("click", () => {
          if (selectedCompIds.includes(item.id)) {
            selectedCompIds = selectedCompIds.filter((x) => x !== item.id);
          } else {
            selectedCompIds.push(item.id);
          }
          renderSelectedChips();
          renderCompPicker();
        });
        grid.appendChild(btn);
      }
      container.appendChild(grid);
    }
  }

  function renderIntPicker() {
    const q = document.getElementById("int-search-input").value.trim();
    const container = document.getElementById("int-picker-list");
    container.innerHTML = "";
    const order = ["pharmacologic", "device", "nursing"];
    const grouped = new Map();

    for (const it of KB.interventions) {
      if (activeModalityFilter !== "all" && it.modality !== activeModalityFilter) continue;
      if (!matchesSearch(it, q)) continue;
      if (!grouped.has(it.modality)) grouped.set(it.modality, []);
      grouped.get(it.modality).push(it);
    }

    if (grouped.size === 0) {
      container.innerHTML = `<div class="picker-empty">${escHtml(UI_STRINGS[lang].emptySearch)}</div>`;
      return;
    }

    for (const mod of order) {
      const items = grouped.get(mod);
      if (!items || items.length === 0) continue;
      const m = MOD_META[mod];
      const hdr = document.createElement("div");
      hdr.className = "picker-group-hdr";
      hdr.textContent = `${m.icon} ${lang === "en" ? m.en : m.zh} (${items.length})`;
      container.appendChild(hdr);

      const grid = document.createElement("div");
      grid.className = "picker-items-grid";
      for (const item of items) {
        const btn = document.createElement("button");
        btn.type = "button";
        const isSel = selectedIntIds.includes(item.id);
        btn.className = "pick-pill" + (isSel ? " selected" : "");
        btn.textContent = `${m.icon} ${lang === "en" ? item.en : item.zh}`;
        btn.addEventListener("click", () => {
          if (selectedIntIds.includes(item.id)) {
            selectedIntIds = selectedIntIds.filter((x) => x !== item.id);
          } else {
            selectedIntIds.push(item.id);
          }
          renderSelectedChips();
          renderIntPicker();
        });
        grid.appendChild(btn);
      }
      container.appendChild(grid);
    }
  }

  function updateLiveFreeTextPreview() {
    const raw = document.getElementById("free-text-input").value.trim();
    const clearBtn = document.getElementById("btn-clear-freetext");
    const bar = document.getElementById("live-detect-bar");
    clearBtn.hidden = !raw;
    if (!raw) {
      bar.hidden = true;
      bar.innerHTML = "";
      return;
    }
    const ext = extractFromFreeText(raw);
    const tags = [];
    for (const cid of ext.compIds) {
      const c = compById.get(cid);
      if (c) tags.push(lang === "en" ? c.en : c.zh);
    }
    for (const bid of ext.intIds) {
      const b = intById.get(bid);
      if (b) {
        const m = MOD_META[b.modality] || MOD_META.pharmacologic;
        tags.push(`${m.icon} ${lang === "en" ? b.en : b.zh}`);
      }
    }
    if (tags.length === 0) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    bar.innerHTML =
      `<span>${escHtml(UI_STRINGS[lang].detectedPrefix)}</span>` +
      tags.map((x) => `<span class="detect-tag">${escHtml(x)}</span>`).join("");
  }

  function renderAssessmentResult(res) {
    const t = UI_STRINGS[lang];
    const isEn = lang === "en";

    // Patient context banner
    const banner = document.getElementById("patient-banner");
    const summaryText =
      res.patientSummary ||
      res.compIds
        .map((cid) => {
          const c = compById.get(cid);
          return c ? (isEn ? c.en : c.zh) : cid;
        })
        .join(" · ");
    banner.innerHTML = `<strong>${escHtml(t.currentPatientPrefix)}</strong>${escHtml(summaryText)}`;

    // Auto-discovery notice
    const notice = document.getElementById("auto-discover-notice");
    if (res.autoDiscovered) {
      notice.textContent = t.autoDiscoverMsg;
      notice.hidden = false;
    } else {
      notice.hidden = true;
    }

    // Verdicts list
    const vList = document.getElementById("verdicts-list");
    vList.innerHTML = "";
    for (const item of res.orderResults) {
      const risk = item.risk_level || "unknown";
      const badgeText = t.badges[risk] || t.badges.unknown;
      const m = MOD_META[item.modality] || MOD_META.pharmacologic;
      const ordName = `${m.icon} ${isEn ? item.b_en : item.b_zh}`;
      const condName = isEn ? item.a_en : item.a_zh;

      const card = document.createElement("article");
      card.className = `verdict-card risk-${risk}`;
      card.innerHTML = `
        <div class="verdict-head">
          <span class="verdict-pill">${escHtml(badgeText)}</span>
          <span class="verdict-order">${escHtml(ordName)}</span>
        </div>
        <div class="verdict-cond">${escHtml(t.againstCondition)}${escHtml(condName)}</div>
        <div class="verdict-reason"><strong>${escHtml(t.reasonPrefix)}</strong>${escHtml(item.plain_reason)}</div>
      `;
      vList.appendChild(card);
    }

    // Role-specific action cards
    document.getElementById("physician-list").innerHTML = res.physicianBullets
      .map((b) => `<li>${formatInlineMd(b)}</li>`)
      .join("");
    document.getElementById("nurse-list").innerHTML = res.nurseBullets
      .map((b) => `<li>${formatInlineMd(b)}</li>`)
      .join("");

    // Collapsed guidelines & drug labels
    const evList = res.evidence || [];
    document.getElementById("ui-evidence-summary").textContent = t.evidenceSummary(evList.length);
    const evDrawer = document.getElementById("evidence-drawer");
    evDrawer.open = false;

    const evContainer = document.getElementById("evidence-list");
    evContainer.innerHTML = evList
      .map((ev, idx) => {
        const links = [];
        if (ev.pmid) {
          links.push(
            `<a href="https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(ev.pmid)}/" target="_blank" rel="noopener noreferrer">PMID:${escHtml(ev.pmid)} ↗</a>`
          );
        }
        if (ev.doi) {
          links.push(
            `<a href="https://doi.org/${encodeURIComponent(ev.doi)}" target="_blank" rel="noopener noreferrer">DOI:${escHtml(ev.doi)} ↗</a>`
          );
        }
        if (links.length === 0 && ev.url) {
          links.push(
            `<a href="${escHtml(ev.url)}" target="_blank" rel="noopener noreferrer">${escHtml(t.fdaLink)}</a>`
          );
        }
        const srcLine = [ev.source, links.join(" · ")].filter(Boolean).join(" | ");
        const snipHtml = ev.snippet ? `<div class="ev-snippet">${escHtml(ev.snippet)}</div>` : "";
        return `
          <div class="ev-card">
            <div class="ev-meta">
              <span class="ev-badge">${escHtml(t.evTag(idx + 1))}</span>
              <span class="ev-links">${srcLine}</span>
            </div>
            <div class="ev-title">${escHtml(ev.title)}</div>
            ${snipHtml}
          </div>
        `;
      })
      .join("");
  }

  let lastAssessmentInput = null;

  function selectQuickCase(caseId) {
    const c = KB.quick_cases.find((x) => x.id === caseId);
    if (!c) return;
    activeCaseId = c.id;
    renderQuickCases();
    document.getElementById("custom-drawer").open = false;
    document.getElementById("custom-validation-msg").hidden = true;

    lastAssessmentInput = {
      type: "quick",
      caseId: c.id,
    };
    const res = runClinicalAssessment({
      patientSummary: lang === "en" ? c.summary_en : c.summary_zh,
      compIds: c.complications,
      intIds: c.interventions,
      abnormalSigns: c.abnormal_signs,
      patientFactors: c.patient_factors,
    });
    renderAssessmentResult(res);
  }

  function runCustomCheck() {
    const msgBox = document.getElementById("custom-validation-msg");
    msgBox.hidden = true;

    const freeText = document.getElementById("free-text-input").value.trim();
    const ext = extractFromFreeText(freeText);

    const compIds = Array.from(new Set([...selectedCompIds, ...ext.compIds]));
    const intIds = Array.from(new Set([...selectedIntIds, ...ext.intIds]));
    const patientFactors = ext.patientFactors;

    if (compIds.length === 0) {
      msgBox.textContent = UI_STRINGS[lang].needInputMsg;
      msgBox.hidden = false;
      return;
    }

    activeCaseId = null;
    renderQuickCases();

    const summary =
      freeText ||
      compIds
        .map((cid) => {
          const c = compById.get(cid);
          return c ? (lang === "en" ? c.en : c.zh) : cid;
        })
        .join("、");

    lastAssessmentInput = {
      type: "custom",
      freeText,
      compIds,
      intIds,
      patientFactors,
    };

    const res = runClinicalAssessment({
      patientSummary: summary,
      compIds,
      intIds,
      abnormalSigns: [],
      patientFactors,
    });
    renderAssessmentResult(res);

    document.getElementById("custom-drawer").open = false;
    document.getElementById("results-anchor").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function clearCustomForm() {
    selectedCompIds = [];
    selectedIntIds = [];
    document.getElementById("free-text-input").value = "";
    document.getElementById("comp-search-input").value = "";
    document.getElementById("int-search-input").value = "";
    document.getElementById("custom-validation-msg").hidden = true;
    updateLiveFreeTextPreview();
    renderSelectedChips();
    renderCompPicker();
    renderIntPicker();
  }

  function switchLanguage(newLang) {
    if (newLang !== "zh" && newLang !== "en") return;
    lang = newLang;
    renderStaticCopy();
    renderQuickCases();
    renderSelectedChips();
    renderCompPicker();
    renderIntPicker();
    updateLiveFreeTextPreview();

    if (lastAssessmentInput) {
      if (lastAssessmentInput.type === "quick") {
        selectQuickCase(lastAssessmentInput.caseId);
      } else {
        const res = runClinicalAssessment({
          patientSummary:
            lastAssessmentInput.freeText ||
            lastAssessmentInput.compIds
              .map((cid) => {
                const c = compById.get(cid);
                return c ? (lang === "en" ? c.en : c.zh) : cid;
              })
              .join(" · "),
          compIds: lastAssessmentInput.compIds,
          intIds: lastAssessmentInput.intIds,
          abnormalSigns: [],
          patientFactors: lastAssessmentInput.patientFactors,
        });
        renderAssessmentResult(res);
      }
    }
  }

  function bindEvents() {
    document.getElementById("btn-lang-zh").addEventListener("click", () => switchLanguage("zh"));
    document.getElementById("btn-lang-en").addEventListener("click", () => switchLanguage("en"));

    const freeInput = document.getElementById("free-text-input");
    freeInput.addEventListener("input", updateLiveFreeTextPreview);
    freeInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        runCustomCheck();
      }
    });

    document.getElementById("btn-clear-freetext").addEventListener("click", () => {
      freeInput.value = "";
      updateLiveFreeTextPreview();
      freeInput.focus();
    });

    document.getElementById("comp-search-input").addEventListener("input", renderCompPicker);
    document.getElementById("int-search-input").addEventListener("input", renderIntPicker);

    document.querySelectorAll(".mod-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        activeModalityFilter = tab.dataset.mod || "all";
        document.querySelectorAll(".mod-tab").forEach((x) => x.classList.toggle("active", x === tab));
        renderIntPicker();
      });
    });

    document.getElementById("btn-run-check").addEventListener("click", runCustomCheck);
    document.getElementById("btn-clear-form").addEventListener("click", clearCustomForm);
  }

  async function init() {
    const qp = new URLSearchParams(window.location.search);
    if (qp.get("lang") === "en") lang = "en";

    const resp = await fetch("./data/knowledge_bundle.json", { cache: "no-cache" });
    if (!resp.ok) throw new Error("Failed to load clinical knowledge bundle");
    KB = await resp.json();

    for (const c of KB.complications) compById.set(c.id, c);
    for (const b of KB.interventions) intById.set(b.id, b);
    for (const e of KB.evidence) evidenceById.set(e.id, e);

    bindEvents();
    renderStaticCopy();
    renderSelectedChips();
    renderCompPicker();
    renderIntPicker();

    // Default: highlight and render Case 1 immediately on page load
    if (KB.quick_cases && KB.quick_cases.length > 0) {
      selectQuickCase(KB.quick_cases[0].id);
    }
  }

  init().catch((err) => {
    const banner = document.getElementById("patient-banner");
    if (banner) {
      banner.textContent = "加载临床规则库失败，请刷新页面重试。" + (err && err.message ? ` (${err.message})` : "");
    }
  });
})();
