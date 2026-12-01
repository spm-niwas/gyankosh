import type { DriveDoc, RepoKey } from '../types/gyankosh';

export const ITEMS_PER_PAGE = 25;
export const MAX_CUSTOM_LISTS = 10;

export const INITIAL_DRIVE_DOCS: DriveDoc[] = [
  {
    id: 'drive-sop-01',
    type: 'internal',
    category: 'SOPs & Guidelines',
    state: 'National',
    title: 'SOP for Rural Greywater Management & Twin-Leach / Soak Pit Design',
    code: 'SPM-NIWAS/SOP/2025/04',
    year: 2025,
    authors: ['Technical Engineering Division, SPM-NIWAS'],
    venue: 'SPM-NIWAS Standard Operating Procedures',
    driveFolder: 'SPM-NIWAS_Knowledge_Repository/SOPs',
    driveUrl: 'https://drive.google.com/drive/folders/spm-niwas-sops',
    fileSize: '4.2 MB (PDF)',
    lastSynced: 'Synced via Service Account',
    abstract:
      'Comprehensive technical guidelines for household and community-level greywater treatment in rural Gram Panchayats under SBM-G Phase II. Covers hydraulic loading rates, silt trap sizing, soil percolation testing, and O&M protocols for high-water-table alluvial blocks.',
    keyParameters: [
      'Design flow: 55–70 LPCD greywater generation',
      'Minimum vertical clearance from seasonal high water table: 1.2 m',
      'Silt/grease trap retention time: minimum 2 hours',
      'O&M desludging interval: every 6–9 months by GP sanitation worker'
    ]
  },
  {
    id: 'drive-trn-02',
    type: 'internal',
    category: 'Training Modules',
    state: 'National',
    title: 'Training Manual: O&M of Solar-Based Piped Water Supply Schemes under JJM',
    code: 'SPM-NIWAS/TRN/2025/11',
    year: 2025,
    authors: ['Capacity Building Wing, SPM-NIWAS & NJJM'],
    venue: 'SPM-NIWAS National Training Compendium',
    driveFolder: 'SPM-NIWAS_Knowledge_Repository/Training_Manuals',
    driveUrl: 'https://drive.google.com/drive/folders/spm-niwas-training',
    fileSize: '8.7 MB (PDF)',
    lastSynced: 'Synced via Service Account',
    abstract:
      'Field-ready master trainer handbook for VWSC members, Jal Sahiyas, and block engineers managing solar-powered single-village water supply schemes. Includes troubleshooting checklists for submersible BLDC pumps, MPPT controllers, and chlorination dosing units.',
    keyParameters: [
      'PV array tilt optimization & fortnightly dust cleaning SOP',
      'Residual chlorine target at tail-end tap: 0.2 to 0.5 mg/L',
      'Preventive maintenance logbook templates for VWSCs',
      'Tariff calculation worksheet for lifecycle replacement fund'
    ]
  },
  {
    id: 'drive-cs-03',
    type: 'internal',
    category: 'State Case Studies',
    state: 'Odisha',
    title: 'Compendium of Faecal Sludge & Septage Management (FSSM) Models in Peri-Urban India',
    code: 'SPM-NIWAS/CS/2024/09',
    year: 2024,
    authors: ['Urban-Rural Convergence Cell, SPM-NIWAS'],
    venue: 'SPM-NIWAS Best Practice Series',
    driveFolder: 'SPM-NIWAS_Knowledge_Repository/State_Case_Studies',
    driveUrl: 'https://drive.google.com/drive/folders/spm-niwas-casestudies',
    fileSize: '11.4 MB (PDF)',
    lastSynced: 'Synced via Service Account',
    abstract:
      'Comparative field evaluation of 14 functional Faecal Sludge Treatment Plants (FSTPs) across Odisha, Tamil Nadu, and West Bengal. Analyzes cluster-based rural-urban co-treatment models, SHG-led operations, co-composting revenue streams, and pathogen inactivation compliance.',
    keyParameters: [
      'Cluster catchment radius: 15–20 km around municipal FSTPs',
      'Helminth egg standard: < 1 egg/g total solids for biosolids reuse',
      'SHG operational cost recovery: 68%–85% via desludging fees + compost',
      'Scheduled desludging cycle: 3 years for twin-pit/septic tanks'
    ]
  },
  {
    id: 'drive-adv-04',
    type: 'internal',
    category: 'Policy Advisories',
    state: 'West Bengal',
    title: 'Arsenic & Fluoride Mitigation Technologies: Field Evaluation & Sustainability Report',
    code: 'SPM-NIWAS/ADV/2026/01',
    year: 2026,
    authors: ['Water Quality & Surveillance Lab, SPM-NIWAS'],
    venue: 'SPM-NIWAS Policy Advisory Note',
    driveFolder: 'SPM-NIWAS_Knowledge_Repository/Policy_Advisories',
    driveUrl: 'https://drive.google.com/drive/folders/spm-niwas-advisories',
    fileSize: '6.1 MB (PDF)',
    lastSynced: 'Synced via Service Account',
    abstract:
      'Multi-state technical audit of community-scale arsenic and fluoride removal plants in the Gangetic delta and arid hard-rock districts. Evaluates activated alumina, hybrid ion-exchange, and surface-water conjunctive supply transitions with sludge disposal safeguards.',
    keyParameters: [
      'BIS IS 10500 permissible limit: Arsenic ≤ 0.01 mg/L; Fluoride ≤ 1.0 mg/L',
      'Backwash sludge stabilization in concrete-lined containment chambers',
      'Media regeneration frequency & IoT flow-meter telemetry integration',
      'Recommendation: Prioritize multi-village surface water grids where feasible'
    ]
  },
  {
    id: 'drive-sop-05',
    type: 'internal',
    category: 'SOPs & Guidelines',
    state: 'Rajasthan',
    title: 'Water Quality Surveillance & Field Test Kit (FTK) Protocol for Gram Panchayats',
    code: 'SPM-NIWAS/SOP/2025/08',
    year: 2025,
    authors: ['WQMIS Integration Team, SPM-NIWAS'],
    venue: 'SPM-NIWAS Surveillance Manual',
    driveFolder: 'SPM-NIWAS_Knowledge_Repository/SOPs',
    driveUrl: 'https://drive.google.com/drive/folders/spm-niwas-sops',
    fileSize: '3.9 MB (PDF)',
    lastSynced: 'Synced via Service Account',
    abstract:
      'Standardized workflow for 5-woman FTK testing teams at the Gram Panchayat level, covering pre- and post-monsoon source testing, H2S vial bacteriological screening, WQMIS mobile reporting, and sanitary inspection triggers for NABL district lab confirmation.',
    keyParameters: [
      '100% public sources tested twice yearly (chemical) & once (bacteriological)',
      '12 core parameters: pH, Turbidity, Chloride, Total Hardness, Iron, Nitrate, Arsenic, Fluoride, Residual Chlorine, Alkalinity, TDS, Coliform',
      'Mandatory NABL lab re-testing within 48 hours of FTK exceedance',
      'Public display of source water quality status on Panchayat Bhawan wall'
    ]
  },
  {
    id: 'drive-cs-06',
    type: 'internal',
    category: 'State Case Studies',
    state: 'Tamil Nadu',
    title: 'IoT-Enabled Real-Time Water Supply Monitoring & Non-Revenue Water Reduction',
    code: 'SPM-NIWAS/CS/2025/14',
    year: 2025,
    authors: ['Digital WASH Innovation Cell, SPM-NIWAS'],
    venue: 'SPM-NIWAS Technical Case Digest',
    driveFolder: 'SPM-NIWAS_Knowledge_Repository/State_Case_Studies',
    driveUrl: 'https://drive.google.com/drive/folders/spm-niwas-casestudies',
    fileSize: '5.5 MB (PDF)',
    lastSynced: 'Synced via Service Account',
    abstract:
      'Assessment of SCADA and low-cost LoRaWAN ultrasonic flow meters deployed across rural multi-village schemes in Tamil Nadu. Demonstrates how automated pressure and residual chlorine telemetry reduced tail-end inequities and pump energy costs by 22%.',
    keyParameters: [
      'Sensor suite: Electromagnetic bulk flow meter + pressure transducer + ORP/chlorine sensor',
      'Data transmission interval: 15-minute packets to State JJM Dashboard',
      'NRW reduction achieved: from 34% down to 16% within 14 months',
      'Capex recovery period through energy & leak savings: 2.4 years'
    ]
  }
];

export const QUICK_TOPICS = [
  'Faecal Sludge Management India',
  'Arsenic Groundwater Remediation',
  'Jal Jeevan Mission Rural Water',
  'Rural Greywater Treatment',
  'Water Quality Surveillance India'
];

export const ROTATING_SEARCH_HINTS = [
  'Paper: "Faecal Sludge Management India"',
  'Researcher: "Dr. Ashok Gadgil" or ORCID',
  'Paper: "Arsenic Groundwater Remediation"',
  'Person: "Prof. Ligy Philip" (IIT Madras)',
  'SOP: "Rural Greywater Management"',
  'Researcher: "Dr. Abhijit Mukherjee"',
  'DOI: "10.1016/j.watres.2024.121045"'
];

export const PRESET_RESEARCHERS = [
  {
    name: 'Dr. Ashok Gadgil',
    role: 'Safe Drinking Water & Arsenic Remediation',
    orcid: '',
    searchQuery: 'Ashok Gadgil'
  },
  {
    name: 'Prof. Ligy Philip',
    role: 'IIT Madras — Wastewater & Rural Sanitation',
    orcid: '0000-0002-4069-227X',
    searchQuery: 'Ligy Philip'
  },
  {
    name: 'Dr. Abhijit Mukherjee',
    role: 'IIT Kharagpur — Groundwater & Arsenic Hydrology',
    orcid: '0000-0002-0150-5162',
    searchQuery: 'Abhijit Mukherjee'
  },
  {
    name: 'Prof. Soumya Kanti Maiti',
    role: 'Environmental & Water Quality Engineering',
    orcid: '',
    searchQuery: 'Soumya Kanti Maiti'
  }
];

export const REPOSITORY_OPTIONS: Array<{ id: RepoKey; label: string }> = [
  { id: 'openalex', label: 'OpenAlex' },
  { id: 'crossref', label: 'Crossref' },
  { id: 'semanticscholar', label: 'Semantic Scholar' },
  { id: 'europepmc', label: 'Europe PMC' },
  { id: 'pubmed', label: 'PubMed' },
  { id: 'doaj', label: 'DOAJ' },
  { id: 'core', label: 'CORE' },
  { id: 'datacite', label: 'DataCite' },
  { id: 'openaire', label: 'OpenAIRE' },
  { id: 'worldbank', label: 'World Bank' },
  { id: 'whoiris', label: 'WHO IRIS' },
  { id: 'orcid', label: 'ORCID Researchers' }
];

export const SOURCE_BUNDLES: Array<{
  id: string;
  label: string;
  description: string;
  repos: RepoKey[];
}> = [
  {
    id: 'all',
    label: 'All Sources',
    description: 'Search all 12 scholarly, policy, biomedical, and researcher repositories',
    repos: [
      'openalex',
      'crossref',
      'semanticscholar',
      'europepmc',
      'pubmed',
      'doaj',
      'core',
      'datacite',
      'openaire',
      'worldbank',
      'whoiris',
      'orcid'
    ]
  },
  {
    id: 'policy',
    label: 'Policy & Grey Lit',
    description: 'World Bank reports, WHO IRIS, OpenAIRE, and CORE institutional repositories',
    repos: ['worldbank', 'whoiris', 'openaire', 'core']
  },
  {
    id: 'biomedical',
    label: 'Biomedical & Health',
    description: 'PubMed, Europe PMC, DOAJ open-access journals, and WHO IRIS',
    repos: ['pubmed', 'europepmc', 'doaj', 'whoiris']
  },
  {
    id: 'citations',
    label: 'Citation Graphs',
    description: 'OpenAlex, Crossref, Semantic Scholar, DataCite, and ORCID Researchers',
    repos: ['openalex', 'crossref', 'semanticscholar', 'datacite', 'orcid']
  }
];

export const INDIAN_STATES_AND_UTS = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal'
];
