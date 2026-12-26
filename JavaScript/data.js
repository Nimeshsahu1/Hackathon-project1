// Demonstration records only. Replace these entries with verified provider information/API data before real-world use.
const DOCS=[
{id:"income",name:"Income certificate",detail:"Recent certificate issued by the competent authority."},
{id:"domicile",name:"Domicile certificate",detail:"Proof of state residence, if required by the scheme."},
{id:"marks",name:"Academic marksheet",detail:"Latest qualifying examination marksheet."},
{id:"enroll",name:"College bonafide / admission proof",detail:"Proof of current admission or enrolment."},
{id:"bank",name:"Bank account details",detail:"Passbook or verified account details in the student's name."},
{id:"id",name:"Identity proof",detail:"A valid identity document as required by the provider."},
{id:"photo",name:"Recent passport-size photograph",detail:"A clear digital photograph."}
];
const S=[
{id:"pragati-demo",name:"AICTE Pragati Scholarship (Demo entry)",by:"AICTE",type:"Government",level:"Undergraduate",amount:50000,due:"2027-01-31",basis:"Merit-cum-means",income:800000,marks:60,state:"",category:"All",stream:"Technical education",docs:["income","marks","enroll","bank","id"],description:"Illustrative record for demonstrating the interface. Confirm current eligibility, award amount and dates with the official provider."},
{id:"central-demo",name:"Central Sector Scholarship (Demo entry)",by:"Department of Higher Education",type:"Government",level:"Undergraduate",amount:12000,due:"2027-02-15",basis:"Merit-cum-means",income:450000,marks:80,state:"",category:"All",stream:"All streams",docs:["income","marks","enroll","bank","id"],description:"Illustrative record only. The actual scheme criteria and application window may differ by academic year."},
{id:"mp-demo",name:"Madhya Pradesh Student Support (Demo entry)",by:"State scholarship department",type:"Government",level:"Undergraduate",amount:20000,due:"2027-02-28",basis:"Need-based",income:300000,marks:0,state:"Madhya Pradesh",category:"SC / ST / OBC",stream:"All streams",docs:["income","domicile","enroll","bank","id"],description:"Sample state-level listing for UI demonstration. Check the relevant MP portal for applicable schemes."},
{id:"foundation-demo",name:"Reliance Foundation Undergraduate Scholarship (Demo entry)",by:"Reliance Foundation",type:"Private",level:"Undergraduate",amount:200000,due:"2027-03-15",basis:"Merit-cum-means",income:1500000,marks:60,state:"",category:"All",stream:"All streams",docs:["income","marks","enroll","bank","id"],description:"Sample listing for layout demonstration. Refer to the foundation's official announcement for current details."},
{id:"engineering-demo",name:"Future Engineers Grant (Demo entry)",by:"Education Support Foundation",type:"Private",level:"Undergraduate",amount:50000,due:"2027-03-30",basis:"Merit",income:800000,marks:70,state:"",category:"All",stream:"Engineering",docs:["income","marks","enroll","id"],description:"Fictional demonstration opportunity. Not an active or verified scholarship."},
{id:"international-demo",name:"Global Study Award (Demo entry)",by:"International Education Trust",type:"International",level:"Postgraduate",amount:250000,due:"2027-04-30",basis:"Merit",income:0,marks:75,state:"",category:"All",stream:"All streams",docs:["marks","id","enroll"],description:"Fictional demonstration opportunity. Not an active or verified scholarship."}
];