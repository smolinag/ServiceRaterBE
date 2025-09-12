const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand, QueryCommand } = require("@aws-sdk/lib-dynamodb");
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");

const uploadFileToS3 = async (fileName, fileContent, fileType) => {
  try {
    console.log(`Uploading file: ${fileName} with type: ${fileType} to S3"`);
    const s3 = new S3Client();
    let contentType;
    switch (fileType) {
      case "jpeg":
      case "jpg":
        contentType = "image/jpeg";
        break;
      case "png":
        contentType = "image/png";
        break;
      case "gif":
        contentType = "image/gif";
        break;
      case "bmp":
        contentType = "image/bmp";
        break;
      case "webp":
        contentType = "image/webp";
        break;
      case "pdf":
        contentType = "application/pdf";
        break;
      default:
        contentType = "application/octet-stream"; // Default for unknown file types
    }

    const params = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: fileName,
      Body: Buffer.from(fileContent, "base64"),
      ContentType: contentType,
    };
    console.log("S3 upload parameters:", params);

    await s3.send(new PutObjectCommand(params));
    return true;
  } catch (err) {
    console.log(err);
    return false;
  }
};

const updateRatings = async (id, prevName, newName, dynamoDB) => {
  let statusCode = 400;
  if (!id || !prevName || !newName) return statusCode;
  let ratings = [];
  let params = {
    TableName: process.env.RATING_TABLE,
    ExpressionAttributeValues: {
      ":id": id,
      ":name": prevName,
    },
    KeyConditionExpression: "id = :id",
    FilterExpression: "employeeName = :name",
  };
  try {
    const data = await dynamoDB.send(new QueryCommand(params));
    ratings = data.Items;
  } catch (err) {
    console.error("Error getting ratings for id: " + id + ", name: " + prevName, err);
    statusCode = 500;
  }
  ratings.forEach(async (rating) => {
    rating.employeeName = newName;
    const updateParams = {
      TableName: process.env.RATING_TABLE,
      Item: rating,
    };
    try {
      await dynamoDB.send(new PutCommand(updateParams));
    } catch (error) {
      console.error("Error updating rating:", error);
      statusCode = 500;
    }
  });
  console.log(`Updated ${ratings.length} ratings with new employee name: ${newName}`);
  statusCode = 200;
  return statusCode;
};

const updateEmployee = async (event) => {
  const client = new DynamoDBClient({});
  const dynamoDB = DynamoDBDocumentClient.from(client);

  let statusCode = 400;
  let updatedEmployee = {};
  let data = JSON.parse(event.body);
  console.log("Received data:", data);

  if (data && data.id && data.rangeId) {
    //Get employee to update
    let employeeToUpdate = null;
    const getParams = {
      TableName: process.env.EMPLOYEE_TABLE,
      KeyConditionExpression: "id = :id and rangeId = :rangeId",
      ExpressionAttributeValues: {
        ":id": data.id,
        ":rangeId": data.rangeId,
      },
    };
    try {
      const result = await dynamoDB.send(new QueryCommand(getParams));
      if (result.Items.length === 0) {
        statusCode = 404;
        console.error(`Employee with id ${data.id} and rangeId ${data.rangeId} not found`);
      } else {
        employeeToUpdate = result.Items[0];
        console.log("Employee to update:", employeeToUpdate);
      }
    } catch (error) {
      console.error("Error fetching employee:", error);
      statusCode = 500;
    }

    if (employeeToUpdate) {
      if (event["queryStringParameters"]) {
        const photoChanged = event["queryStringParameters"]["photoChanged"];
        if (photoChanged && photoChanged === "true" && data.fileContent && data.contentType) {
          //Upload file to S3 if provided
          if (data.fileContent && data.contentType) {
            fileName = `${data.id}/${data.employeeName}.${data.contentType}`;
            employeeToUpdate.photoUrl = fileName;
            console.log("File name:", fileName);
            const uploadSuccess = await uploadFileToS3(fileName, data.fileContent, data.contentType);
            if (!uploadSuccess) {
              return {
                statusCode: 500,
                headers: {
                  "Access-Control-Allow-Origin": "*",
                  "Access-Control-Allow-Credentials": true,
                },
                body: JSON.stringify({ error: "Could not upload photo" }),
              };
            }
          }
        }
      }

      if (data.employeeName && data.employeeName !== employeeToUpdate.employeeName) {
        //Update employeeName in Ratings
        statusCode = await updateRatings(data.id, employeeToUpdate.employeeName, data.employeeName, dynamoDB);
      }

      employeeToUpdate.employeeName = data.employeeName || employeeToUpdate.employeeName;
      employeeToUpdate.updatedAt = new Date().toISOString();
      employeeToUpdate.version = employeeToUpdate.version ? employeeToUpdate.version + 1 : 1;
      employeeToUpdate.updatedFromDeviceId = data.updatedFromDeviceId;
      employeeToUpdate.updatedFromDeviceAlias = data.updatedFromDeviceAlias || data.updatedFromDeviceId;
      const params = {
        TableName: process.env.EMPLOYEE_TABLE,
        Item: employeeToUpdate,
      };
      console.log("Update request params:", params);
      try {
        await dynamoDB.send(new PutCommand(params));
        statusCode = 200;
        updatedEmployee = employeeToUpdate;
        console.log("Updated employee:", updatedEmployee);
      } catch (error) {
        console.error("Error updating employee:", error);
        statusCode = 500;
      }
    }
  }
  return {
    statusCode,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": true,
    },
    body: JSON.stringify(updatedEmployee),
  };
};

module.exports = {
  handler: updateEmployee,
};
