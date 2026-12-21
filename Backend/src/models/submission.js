const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const submissionSchema = new Schema({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'user',
    required: true
  },
  problemId: {
    type: Schema.Types.ObjectId,
    ref: 'problem',
    required: true
  },
  code: {
    type: String,
    required: true
  },
  language: {
    type: String,
    required: true,
    enum: ['javascript', 'c++', 'java', 'python'] 
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'Wrong Answer', 'Error', "In Queue", "Processing", "Accepted", "Time Limit Exceeded","Compilation Error","Runtime Error (SIGSEGV)","Runtime Error (SIGXFSZ)","Runtime Error (SIGFPE)","Runtime Error (SIGABRT)","Runtime Error (NZEC)","Runtime Error (Other)","Internal Error","Exec Format Error"],
    default: 'pending'
  },
  runtime: {
    type: Number,  // milliseconds
    default: 0
  },
  memory: {
    type: Number,  // kB
    default: 0
  },
  errorMessage: {
    type: String,
    default: ''
  },
  testCasesPassed: {
    type: Number,
    default: 0
  },
  testCasesTotal: {  // Recommended addition
    type: Number,
    default: 0
  },
  testResults: {
    type: [Schema.Types.Mixed],
    default: []
  }
}, { 
  timestamps: true
});
submissionSchema.index({userId:1,problemId:1});
const Submission = mongoose.model('submission',submissionSchema);

module.exports = Submission;
