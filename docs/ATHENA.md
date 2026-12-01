# Optional Athena reporting over applications JSON

Applications are immutable JSON objects under:

```text
s3://exl-careers-private-{env}/applications/{jobId}/{yyyy}/{mm}/{applicationId}/application.json
```

## Example external table

```sql
CREATE EXTERNAL TABLE IF NOT EXISTS exl_careers_applications (
  applicationId string,
  jobId string,
  jobSlug string,
  createdAt string,
  aiScreeningOptOut boolean,
  candidate struct<
    firstName:string,
    lastName:string,
    email:string,
    mobileE164:string,
    currentLocation:string
  >
)
ROW FORMAT SERDE 'org.openx.data.jsonserde.JsonSerDe'
LOCATION 's3://exl-careers-private-dev/applications/'
TBLPROPERTIES ('has_encrypted_data'='true');
```

Grant the Athena query role KMS decrypt on `alias/exl-careers-private-{env}` and `s3:GetObject` on the private bucket prefix. Do **not** expose raw PII dashboards without access controls.

Recruiter v1 export remains `pnpm apps:export --job <id> --format csv` with 1-hour presigned file links.
