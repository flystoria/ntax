"""Legal provenance for rules shipped with the first NTA 2025 engine release.

The engine stores citations rather than copying legislation into executable code.
Every decision can therefore explain which rule and source section produced it.
"""

LAW_SOURCES = [
    {
        'code': 'NTA25-VAT-143-147',
        'instrument': 'Nigeria Tax Act, 2025',
        'section': '143-147',
        'title': 'VAT imposition, taxable supplies, time of supply and 7.5% rate',
        'source_file': 'NIGERIA-TAX-ADMINISTRATION-ACT-2025.pdf',
        'source_page': 91,
        'notes': 'Provided PDF is titled Nigeria Tax Act, 2025 internally; verify later regulations before production filing.'
    },
    {
        'code': 'NTA25-STAMP-123-126',
        'instrument': 'Nigeria Tax Act, 2025',
        'section': '123-126',
        'title': 'Imposition, denoting, stamping obligation and evidence for stamp duties',
        'source_file': 'NIGERIA-TAX-ADMINISTRATION-ACT-2025.pdf',
        'source_page': 7,
        'notes': 'The supplied PDF table of contents identifies the provisions; instrument-specific rates require the relevant schedule/regulations.'
    },
    {
        'code': 'NTA25-PIT-30-32',
        'instrument': 'Nigeria Tax Act, 2025',
        'section': '30-32',
        'title': 'Individual chargeable income, eligible deductions and proof of claims',
        'source_file': 'NIGERIA-TAX-ADMINISTRATION-ACT-2025.pdf',
        'source_page': 32,
        'notes': 'Includes rent relief of 20% of annual rent subject to a N500,000 cap and documentary evidence requirements.'
    },
    {
        'code': 'NTA25-CIT-56',
        'instrument': 'Nigeria Tax Act, 2025',
        'section': '56',
        'title': 'Rates of tax for companies',
        'source_file': 'NIGERIA-TAX-ADMINISTRATION-ACT-2025.pdf',
        'source_page': 44,
        'notes': 'The exact rate table must be read with the statutory definition and applicable schedules.'
    },
    {
        'code': 'NTA25-PIT-58',
        'instrument': 'Nigeria Tax Act, 2025',
        'section': '58 and Fourth Schedule',
        'title': 'Rates of tax for individuals',
        'source_file': 'NIGERIA-TAX-ADMINISTRATION-ACT-2025.pdf',
        'source_page': 45,
        'notes': 'Individual rates are specified by the Fourth Schedule; the engine must not treat a simplified band table as legal advice.'
    },
    {
        'code': 'NTA25-DEV-59',
        'instrument': 'Nigeria Tax Act, 2025',
        'section': '59',
        'title': 'Four percent development levy and exclusions',
        'source_file': 'NIGERIA-TAX-ADMINISTRATION-ACT-2025.pdf',
        'source_page': 45,
    },
    {
        'code': 'NTA25-VAT-185-186',
        'instrument': 'Nigeria Tax Act, 2025',
        'section': '185-186',
        'title': 'VAT-exempt and zero-rated supplies',
        'source_file': 'NIGERIA-TAX-ADMINISTRATION-ACT-2025.pdf',
        'source_page': 9,
    },
    {
        'code': 'NTA25-VAT-152',
        'instrument': 'Nigeria Tax Act, 2025',
        'section': '152',
        'title': 'VAT invoice content and electronic invoice direction',
        'source_file': 'NIGERIA-TAX-ADMINISTRATION-ACT-2025.pdf',
        'source_page': 92,
    },
    {
        'code': 'NTA25-VAT-154-155',
        'instrument': 'Nigeria Tax Act, 2025',
        'section': '154-155',
        'title': 'VAT collection, remittance and input/output VAT treatment',
        'source_file': 'NIGERIA-TAX-ADMINISTRATION-ACT-2025.pdf',
        'source_page': 93,
    },
    {
        'code': 'NTA25-DEFINITIONS-201',
        'instrument': 'Nigeria Tax Act, 2025',
        'section': '201',
        'title': 'Definitions including small company, taxable person and taxable supplies',
        'source_file': 'NIGERIA-TAX-ADMINISTRATION-ACT-2025.pdf',
        'source_page': 129,
    },
    {
        'code': 'NRSA25-4',
        'instrument': 'Nigeria Revenue Service (Establishment) Act, 2025',
        'section': '4',
        'title': 'Functions of the Nigeria Revenue Service, records, taxpayer identification and technology',
        'source_file': 'NIGERIA_REVENUE_SERVICE_ESTABLISHMENT_ACT_2025_84bc74e1bf.pdf',
    },
    {
        'code': 'JRBA25-4-5',
        'instrument': 'Joint Revenue Board of Nigeria (Establishment) Act, 2025',
        'section': '4-5',
        'title': 'Joint revenue coordination, taxpayer rights and shared taxpayer data',
        'source_file': 'Joint_Revenue_Board_Est_Act_2025_5d23f3af26.pdf',
    },
    {
        'code': 'JRBA25-23-29',
        'instrument': 'Joint Revenue Board of Nigeria (Establishment) Act, 2025',
        'section': '23-29',
        'title': 'Tax Appeal Tribunal and appeal administration',
        'source_file': 'Joint_Revenue_Board_Est_Act_2025_5d23f3af26.pdf',
    },
    {
        'code': 'JRBA25-46-47',
        'instrument': 'Joint Revenue Board of Nigeria (Establishment) Act, 2025',
        'section': '46-47',
        'title': 'Tax Ombud complaints and records',
        'source_file': 'Joint_Revenue_Board_Est_Act_2025_5d23f3af26.pdf',
    },
]
