/** Which jobs to show: everything, or only tech / non-tech roles. */
export type RoleFilter = "all" | "tech" | "non-tech";

/** Business roles whose titles also contain a tech word ("Technical Recruiter", "Product Marketing Manager"). */
const NON_TECH =
  /\b(recruit\w*|talent|sourcer|marketing|marketer|sales(?! ?force)|account (executive|manager|director)|business development|partnerships?|partner manager|counsel|legal|attorney|paralegal|accountants?|accounting|payroll|tax|treasury|audit(or)?|compliance|customer (success|support|service|experience)|copywriter|people (partner|operations|ops)|hr|human resources|procurement|facilities|executive assistant|product (specialist|counsel|operations|support)|(manufacturing|assembly|machine|maintenance) (operator|technician))\b/i;

/** Clearly technical, even if a business word is in the title ("Software Engineer, Payroll"). */
const STRONG_TECH =
  /\b(engineers?|engineering|developers?|programmers?|swe|sre|architects?|solutions? architecture|tech lead|devops|devsecops|data (scientists?|science|analysts?|analytics)|business intelligence|incident responder|designers?|product (manager|owner|lead|designer)|(full|front|back)[ -]?(stack|end)|ingenieur|entwickler|d[ée]veloppeur|desenvolvedor\w*|desarrollador\w*|engenheir\w*)\b/i;

const TECH =
  /\b(software|data|analytics|machine learning|ml|ai|llm|deep learning|research (scientist|fellow)|scientists?|quant\w*|security|cyber\w*|infosec|infrastructure|platform|cloud|network|systems? admin\w*|sysadmin|it|information technology|help ?desk|qa|sdet|test(er|ing)|quality assurance|automation|robotics|firmware|hardware|mechatronics|avionics|embedded|blockchain|smart contracts?|protocol|cryptograph\w*|product|design|ux|ui|user research\w*|technical|technology|tech lead|cto|ciso|scrum|agile|android|ios|mobile|web|java|python|golang|rust|react|salesforce|databases?|dba|penetration|threat|soc analyst)\b/i;

/** Hiring roles that name the team they hire for ("Design Recruiter", "Talent Partner, Engineering"). */
const HIRING = /\b(engineering (recruit\w*|talent|sourcer)|(recruit\w*|talent|sourcer)\b.*\b(engineer\w*|design\w*|product))\b/i;

/** Is this a tech role (engineering, data, AI, IT, security, product, design)? Decided from the title only. */
export function isTechRole(title: string): boolean {
  if (HIRING.test(title)) return false;
  if (STRONG_TECH.test(title)) return true;
  if (NON_TECH.test(title)) return false;
  return TECH.test(title);
}

export const matchesRole = (tech: boolean, role: RoleFilter) => role === "all" || tech === (role === "tech");
