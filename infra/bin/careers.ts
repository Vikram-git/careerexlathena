#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { CareersStack } from "../lib/careers-stack";

const app = new cdk.App();
const envName = String(app.node.tryGetContext("env") ?? "dev");

new CareersStack(app, `ExlCareers-${envName}`, {
  envName,
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? "us-east-1",
  },
  description:
    "EXL Careers — S3 JSON storage, CloudFront OAC, VAPID secret, push sender",
});
