const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, QueryCommand } = require("@aws-sdk/lib-dynamodb");

const getEmployees = async (event) => {
  const client = new DynamoDBClient({});
  const dynamoDB = DynamoDBDocumentClient.from(client);
  let employees = [];
  let statusCode = 400;

  console.log(event);

  if (event["queryStringParameters"] && event.queryStringParameters.id) {
    const params = {
      TableName: process.env.EMPLOYEE_TABLE,
      KeyConditionExpression: "id = :id",
      ExpressionAttributeValues: { ":id": event.queryStringParameters.id },
    };
    try {
      const result = await dynamoDB.send(new QueryCommand(params));
      employees = result.Items;
      statusCode = 200;
    } catch (error) {
      console.error("Error fetching employee:", error);
      statusCode = 500;
    }
  }
  return {
    statusCode,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": true,
    },
    body: JSON.stringify(employees),
  };
};

module.exports = {
  handler: getEmployees,
};
