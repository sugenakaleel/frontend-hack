import type { Comparison, PassportSkill } from '../../services/learningApi';

export function passportSections(
  skills: readonly PassportSkill[],
  comparison?: Comparison,
) {
  const current = skills.filter((skill) => skill.status === 'active');
  const recorded = new Set(
    current.map((skill) => skill.canonical_name.trim().toLowerCase()),
  );
  const targets =
    comparison?.skills.filter(
      (skill) =>
        (skill.status === 'not_in_passport' ||
          skill.status === 'archived_from_passport') &&
        !recorded.has(skill.catalogue_skill.trim().toLowerCase()),
    ) ?? [];
  return { current, targets };
}

export function focusOptions(goal: string): string[] {
  if (/software|programming|برمج|حاسو/i.test(goal))
    return [
      'programming_fundamentals',
      'dsa',
      'problem_solving',
      'coding_interviews',
      'backend',
      'frontend',
      'full_stack',
      'databases',
      'api_development',
      'oop',
      'lld',
      'design',
      'cloud',
      'devops',
      'operating_systems',
      'networks',
      'testing',
      'security_fundamentals',
      'portfolio',
      'interviews',
    ];
  if (/cyber|security|أمن سيبراني|أمن المعلومات|الأمن السيبراني/i.test(goal))
    return [
      'security_fundamentals',
      'networks',
      'risk_management',
      'defensive_monitoring',
      'incident_response',
      'cloud_security',
      'compliance',
      'portfolio',
    ];
  if (/cloud|سحاب/i.test(goal))
    return [
      'cloud',
      'cloud_architecture',
      'devops',
      'security_fundamentals',
      'networks',
      'databases',
      'automation',
      'portfolio',
    ];
  if (/mechanical|ميكانيك|ميكانيكية/i.test(goal))
    return [
      'mechanics',
      'thermodynamics',
      'materials',
      'design',
      'manufacturing',
      'controls',
      'practice',
      'portfolio',
    ];
  if (/electrical|كهرباء|كهربائية/i.test(goal))
    return [
      'circuits',
      'power_systems',
      'electronics',
      'controls',
      'renewable_energy',
      'practice',
      'portfolio',
    ];
  if (/business|management|إدارة|الأعمال/i.test(goal))
    return [
      'strategy',
      'operations',
      'accounting',
      'analysis',
      'leadership',
      'communication',
      'entrepreneurship',
      'practice',
      'portfolio',
    ];
  if (/finance|account|financial|مالي|محاسب/i.test(goal))
    return [
      'valuation',
      'reporting',
      'analysis',
      'accounting',
      'risk_management',
      'portfolio',
    ];
  if (/civil|construction|مدني|مدنية|إنشاء/i.test(goal))
    return [
      'structures',
      'planning',
      'materials',
      'surveying',
      'transportation',
      'bim',
      'sustainability',
      'practice',
      'portfolio',
    ];
  if (/marketing|تسويق/i.test(goal))
    return [
      'research',
      'campaigns',
      'analysis',
      'seo',
      'content_strategy',
      'social_media',
      'marketing_analytics',
      'portfolio',
    ];
  if (/data|machine learning|artificial intelligence|بيانات|تعلم الآلة|ذكاء|اصطناعي/i.test(goal))
    return [
      'statistics',
      'data_wrangling',
      'modeling',
      'machine_learning',
      'visualization',
      'analysis',
      'portfolio',
    ];
  return ['foundations', 'analysis', 'practice', 'portfolio'];
}

export function specializationOptions(goal: string): {
  value: string;
  labelKey: string;
}[] {
  if (/software|programming|برمج|حاسو/i.test(goal))
    return [
      { value: 'C', labelKey: 'languageC' },
      { value: 'C++', labelKey: 'languageCpp' },
      { value: 'Java', labelKey: 'languageJava' },
      { value: 'Python', labelKey: 'languagePython' },
      { value: 'JavaScript/TypeScript', labelKey: 'languageJavaScript' },
    ];
  if (/finance|account|financial|مالي|محاسب/i.test(goal))
    return [
      { value: 'Excel', labelKey: 'toolExcel' },
      { value: 'SQL', labelKey: 'toolSql' },
      { value: 'Power BI', labelKey: 'toolPowerBi' },
      { value: 'Financial modeling', labelKey: 'toolFinancialModeling' },
    ];
  if (/cyber|security|أمن سيبراني|أمن المعلومات|الأمن السيبراني/i.test(goal))
    return [
      { value: 'Microsoft Sentinel', labelKey: 'toolSentinel' },
      { value: 'Linux', labelKey: 'toolLinux' },
      { value: 'Wireshark', labelKey: 'toolWireshark' },
      { value: 'Security frameworks', labelKey: 'toolSecurityFrameworks' },
    ];
  if (/cloud|سحاب/i.test(goal))
    return [
      { value: 'Microsoft Azure', labelKey: 'toolAzure' },
      { value: 'Amazon Web Services', labelKey: 'toolAws' },
      { value: 'Google Cloud', labelKey: 'toolGoogleCloud' },
      { value: 'Terraform', labelKey: 'toolTerraform' },
      { value: 'Kubernetes', labelKey: 'toolKubernetes' },
      { value: 'Linux', labelKey: 'toolLinux' },
    ];
  if (/civil|construction|مدني|مدنية|إنشاء/i.test(goal))
    return [
      { value: 'AutoCAD', labelKey: 'toolAutoCad' },
      { value: 'Revit', labelKey: 'toolRevit' },
      { value: 'BIM', labelKey: 'toolBim' },
      { value: 'ETABS', labelKey: 'toolEtabs' },
    ];
  if (/mechanical|ميكانيك/i.test(goal))
    return [
      { value: 'AutoCAD', labelKey: 'toolAutoCad' },
      { value: 'SolidWorks', labelKey: 'toolSolidWorks' },
      { value: 'MATLAB', labelKey: 'toolMatlab' },
      { value: 'ANSYS', labelKey: 'toolAnsys' },
    ];
  if (/electrical|كهرباء|كهربائية/i.test(goal))
    return [
      { value: 'MATLAB', labelKey: 'toolMatlab' },
      { value: 'Simulink', labelKey: 'toolSimulink' },
      { value: 'AutoCAD Electrical', labelKey: 'toolAutoCadElectrical' },
      { value: 'PLC systems', labelKey: 'toolPlc' },
    ];
  if (/marketing|تسويق/i.test(goal))
    return [
      { value: 'SEO', labelKey: 'toolSeo' },
      { value: 'Google Analytics', labelKey: 'toolGoogleAnalytics' },
      { value: 'CRM', labelKey: 'toolCrm' },
      { value: 'Content strategy', labelKey: 'toolContentStrategy' },
    ];
  if (/data|machine learning|artificial intelligence|بيانات|تعلم الآلة|ذكاء|اصطناعي/i.test(goal))
    return [
      { value: 'Python', labelKey: 'languagePython' },
      { value: 'SQL', labelKey: 'toolSql' },
      { value: 'R', labelKey: 'languageR' },
      { value: 'TensorFlow', labelKey: 'toolTensorflow' },
      { value: 'PyTorch', labelKey: 'toolPytorch' },
    ];
  if (/business|management|إدارة|الأعمال/i.test(goal))
    return [
      { value: 'Excel', labelKey: 'toolExcel' },
      { value: 'Power BI', labelKey: 'toolPowerBi' },
      { value: 'SQL', labelKey: 'toolSql' },
      { value: 'Project management', labelKey: 'toolProjectManagement' },
    ];
  return [];
}
